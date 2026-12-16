import os
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

import httpx
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:27018"
os.environ["MONGODB_DB"] = "test_dharaneesh20_phase5"

from backend.db import close_db, connect_db, get_db
from backend.main import app


@pytest_asyncio.fixture
async def client():
    await connect_db()
    db = get_db()
    await db.admin.delete_many({})
    await db.projects.delete_many({})
    await db.github_cache.delete_many({})
    await close_db()
    await connect_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        await ac.post("/api/admin/auth/login", json={"username": "admin", "password": "admin"})
        await ac.post(
            "/api/admin/auth/change-credentials",
            json={
                "current_password": "admin",
                "new_username": "dharaneesh",
                "new_password": "password123456",
            },
        )
        await ac.post(
            "/api/admin/projects",
            json={
                "name": "Demo",
                "slug": "demo",
                "repo_url": "https://github.com/dharaneesh20/demo-repo",
                "services": [],
            },
        )
        yield ac
    await close_db()


@pytest.mark.asyncio
async def test_github_cache_and_stale_fallback(client: AsyncClient):
    branches_resp = httpx.Response(
        200,
        json=[{"name": "main", "commit": {"sha": "aaaa111122223333"}}],
    )
    commits_resp = httpx.Response(
        200,
        json=[
            {
                "sha": "aaaa111122223333",
                "commit": {
                    "message": "Initial commit\n\nDetails",
                    "author": {"name": "Dharaneesh", "date": "2026-12-01T10:00:00Z"},
                },
                "parents": [{"sha": "0000111122223333"}],
            }
        ],
    )
    contrib_resp = httpx.Response(
        200,
        json=[
            {
                "login": "Dharaneesh20",
                "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4",
                "html_url": "https://github.com/Dharaneesh20",
                "contributions": 42,
            }
        ],
    )

    with patch("backend.services.github._fetch_all", new=AsyncMock(return_value=(branches_resp, commits_resp, contrib_resp))) as mock_fetch:
        res1 = await client.get("/api/public/projects/demo/github")
        assert res1.status_code == 200
        d1 = res1.json()
        assert d1["stale"] is False
        assert len(d1["commits"]) == 1
        assert d1["commits"][0]["short_sha"] == "aaaa111"
        assert d1["commits"][0]["branches"] == ["main"]
        assert d1["contributors"][0]["login"] == "Dharaneesh20"
        assert mock_fetch.call_count == 1

        # Second call within 1 hour hits cache, does NOT call GitHub API
        res2 = await client.get("/api/public/projects/demo/github")
        assert res2.status_code == 200
        assert mock_fetch.call_count == 1

    # Expire cache and simulate GitHub 403 rate limit -> returns stale cache
    db = get_db()
    await db.github_cache.update_one(
        {"repo": "dharaneesh20/demo-repo"},
        {"$set": {"fetched_at": datetime.now(timezone.utc) - timedelta(hours=2)}},
    )
    rate_limit_resp = httpx.Response(403, json={"message": "API rate limit exceeded"})
    with patch("backend.services.github._fetch_all", new=AsyncMock(return_value=(rate_limit_resp, rate_limit_resp, rate_limit_resp))):
        res3 = await client.get("/api/public/projects/demo/github")
        assert res3.status_code == 200
        d3 = res3.json()
        assert d3["stale"] is True
        assert len(d3["commits"]) == 1
