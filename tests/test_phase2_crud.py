import os
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:27018"
os.environ["MONGODB_DB"] = "test_dharaneesh20_phase2"

from backend.db import close_db, connect_db, get_db
from backend.main import app


@pytest_asyncio.fixture
async def client():
    await connect_db()
    db = get_db()
    await db.admin.delete_many({})
    await db.projects.delete_many({})
    await db.settings.delete_many({})
    await close_db()
    await connect_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        # Authenticate & change default credentials
        await ac.post("/api/admin/auth/login", json={"username": "admin", "password": "admin"})
        await ac.post(
            "/api/admin/auth/change-credentials",
            json={
                "current_password": "admin",
                "new_username": "dharaneesh",
                "new_password": "password123456",
            },
        )
        yield ac
    await close_db()


@pytest.mark.asyncio
async def test_project_crud_and_settings(client: AsyncClient):
    # Create project
    payload = {
        "name": "Kratos",
        "slug": "kratos",
        "short_description": "Distributed task runner",
        "about": "# Kratos\nA fast task runner.",
        "problem_statement": "Running jobs reliably across nodes.",
        "tech_stack": ["FastAPI", "React", "MongoDB"],
        "repo_url": "https://github.com/dharaneesh20/kratos",
        "services": [
            {
                "name": "frontend",
                "port": 5173,
                "route_prefix": "/",
                "strip_prefix": True,
                "log_source": {"type": "file", "target": "/tmp/kratos-fe.log"},
            },
            {
                "name": "backend",
                "port": 8001,
                "route_prefix": "/api",
                "strip_prefix": True,
                "log_source": {"type": "docker", "target": "kratos-api"},
            },
        ],
    }
    res = await client.post("/api/admin/projects", json=payload)
    assert res.status_code == 201
    assert res.json()["slug"] == "kratos"

    # Duplicate slug -> 409
    res_dup = await client.post("/api/admin/projects", json=payload)
    assert res_dup.status_code == 409

    # List admin projects
    res_list = await client.get("/api/admin/projects")
    assert res_list.status_code == 200
    assert len(res_list.json()["projects"]) == 1

    # Public home & detail
    res_home = await client.get("/api/public/home")
    assert res_home.status_code == 200
    assert len(res_home.json()["projects"]) == 1
    assert res_home.json()["projects"][0]["is_live"] is False

    res_det = await client.get("/api/public/projects/kratos")
    assert res_det.status_code == 200
    assert res_det.json()["name"] == "Kratos"

    # Update project
    payload["short_description"] = "Updated description"
    res_upd = await client.put("/api/admin/projects/kratos", json=payload)
    assert res_upd.status_code == 200
    assert res_upd.json()["short_description"] == "Updated description"

    # Settings: Telegram token encryption + masking + ASCII art whitespace preservation
    ascii_art = "  /\\_/\\\n ( o.o )\n  > ^ <  "
    res_set = await client.put(
        "/api/admin/settings",
        json={
            "telegram_bot_token": "123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ",
            "telegram_chat_id": "987654321",
            "ascii_home": ascii_art,
        },
    )
    assert res_set.status_code == 200
    sdata = res_set.json()
    assert sdata["has_telegram_token"] is True
    assert "ABCDEFGHIJKLMNOPQRSTUVWXYZ" not in sdata["telegram_token_masked"]
    assert sdata["telegram_token_masked"].startswith("12345")
    assert sdata["ascii_home"] == ascii_art

    # Delete project
    res_del = await client.delete("/api/admin/projects/kratos")
    assert res_del.status_code == 200
    res_det_missing = await client.get("/api/public/projects/kratos")
    assert res_det_missing.status_code == 404
