import os
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:27018"
os.environ["MONGODB_DB"] = "test_dharaneesh20_phase1"

from backend.db import close_db, connect_db, get_db
from backend.main import app


@pytest_asyncio.fixture
async def client():
    await connect_db()
    db = get_db()
    await db.admin.delete_many({})
    await db.settings.delete_many({})
    await close_db()
    await connect_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    await close_db()


@pytest.mark.asyncio
async def test_health(client: AsyncClient):
    res = await client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


@pytest.mark.asyncio
async def test_admin_auth_forced_change_and_lockout(client: AsyncClient):
    # 1. Unauthenticated ping fails
    res = await client.get("/api/admin/ping")
    assert res.status_code == 401

    # 2. Login with default admin/admin
    res = await client.post("/api/admin/auth/login", json={"username": "admin", "password": "admin"})
    assert res.status_code == 200
    data = res.json()
    assert data["authenticated"] is True
    assert data["must_change_password"] is True
    set_cookie = res.headers.get("set-cookie", "")
    assert "portal_session=" in set_cookie
    assert "HttpOnly" in set_cookie
    assert "SameSite=strict" in set_cookie or "SameSite=Strict" in set_cookie

    # 3. Blocked from admin features until credentials changed
    res = await client.get("/api/admin/ping")
    assert res.status_code == 403

    # 4. Change credentials
    res = await client.post(
        "/api/admin/auth/change-credentials",
        json={
            "current_password": "admin",
            "new_username": "dharaneesh",
            "new_password": "supersecretpassword123",
        },
    )
    assert res.status_code == 200
    assert res.json()["must_change_password"] is False

    # 5. Now admin ping works
    res = await client.get("/api/admin/ping")
    assert res.status_code == 200
    assert res.json() == {"status": "ready"}

    # 6. Logout and test lockout after 5 failed attempts
    await client.post("/api/admin/auth/logout")
    for i in range(4):
        res = await client.post(
            "/api/admin/auth/login",
            json={"username": "dharaneesh", "password": "wrong"},
        )
        assert res.status_code == 401

    res = await client.post(
        "/api/admin/auth/login",
        json={"username": "dharaneesh", "password": "wrong"},
    )
    assert res.status_code == 429

    # Even right password is locked out
    res = await client.post(
        "/api/admin/auth/login",
        json={"username": "dharaneesh", "password": "supersecretpassword123"},
    )
    assert res.status_code == 429
