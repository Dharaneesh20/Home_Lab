import asyncio
import os
import socket
import threading
import time

import pytest
import pytest_asyncio
import uvicorn
import websockets
from fastapi import FastAPI, Request, Response, WebSocket
from fastapi.responses import HTMLResponse, PlainTextResponse, RedirectResponse, StreamingResponse
from httpx import AsyncClient

os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:27018"
os.environ["MONGODB_DB"] = "test_dharaneesh20_phase3"

from backend.db import close_db, connect_db, get_db
from backend.main import app as portal_app


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _make_dummy_fastapi() -> FastAPI:
    dummy = FastAPI()

    @dummy.get("/users")
    async def users(request: Request, page: int = 1):
        return {
            "service": "dummy-fastapi",
            "page": page,
            "x_forwarded_prefix": request.headers.get("x-forwarded-prefix"),
            "cookie": request.headers.get("cookie", ""),
        }

    @dummy.post("/upload")
    async def upload(request: Request):
        body = await request.body()
        return {"size": len(body), "text": body.decode("utf-8")}

    @dummy.get("/redirect-me")
    async def redirect_me():
        resp = RedirectResponse(url="/dashboard", status_code=302)
        resp.set_cookie("app_sess", "xyz", path="/")
        return resp

    @dummy.get("/stream")
    async def stream():
        async def gen():
            yield b"chunk1-"
            await asyncio.sleep(0.01)
            yield b"chunk2"
        return StreamingResponse(gen(), media_type="text/plain")

    @dummy.websocket("/ws")
    async def ws_endpoint(websocket: WebSocket):
        await websocket.accept()
        data = await websocket.receive_text()
        await websocket.send_text(f"echo:{data}")
        await websocket.close()

    return dummy


def _make_dummy_vite() -> FastAPI:
    vite = FastAPI()

    @vite.get("/")
    async def index():
        return HTMLResponse('<html><script src="/assets/main.js"></script></html>')

    @vite.get("/assets/main.js")
    async def main_js():
        return PlainTextResponse("console.log('vite ok');", media_type="application/javascript")

    return vite


class ServerThread:
    def __init__(self, asgi_app: FastAPI, port: int):
        config = uvicorn.Config(asgi_app, host="127.0.0.1", port=port, log_level="error")
        self.server = uvicorn.Server(config)
        self.thread = threading.Thread(target=self.server.run, daemon=True)

    def start(self):
        self.thread.start()
        for _ in range(50):
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                if s.connect_ex(("127.0.0.1", self.server.config.port)) == 0:
                    return
            time.sleep(0.05)
        raise RuntimeError("Server failed to start")

    def stop(self):
        self.server.should_exit = True
        self.thread.join(timeout=3)


@pytest.fixture(scope="module")
def servers():
    os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:27018"
    os.environ["MONGODB_DB"] = "test_dharaneesh20_phase3"
    import pymongo
    mc = pymongo.MongoClient("mongodb://127.0.0.1:27018")
    mc.drop_database("test_dharaneesh20_phase3")
    mc.close()

    api_port = _free_port()
    vite_port = _free_port()
    offline_port = _free_port()
    portal_port = _free_port()

    api_srv = ServerThread(_make_dummy_fastapi(), api_port)
    vite_srv = ServerThread(_make_dummy_vite(), vite_port)
    portal_srv = ServerThread(portal_app, portal_port)

    api_srv.start()
    vite_srv.start()
    portal_srv.start()

    yield {
        "api_port": api_port,
        "vite_port": vite_port,
        "offline_port": offline_port,
        "portal_port": portal_port,
        "base_url": f"http://127.0.0.1:{portal_port}",
    }

    portal_srv.stop()
    vite_srv.stop()
    api_srv.stop()


@pytest.mark.asyncio
async def test_reverse_proxy_all_features(servers):
    base = servers["base_url"]
    async with AsyncClient(base_url=base, follow_redirects=False) as client:
        # Login & change credentials
        r_login = await client.post("/api/admin/auth/login", json={"username": "admin", "password": "admin"})
        assert r_login.status_code == 200
        r_chg = await client.post(
            "/api/admin/auth/change-credentials",
            json={
                "current_password": "admin",
                "new_username": "dharaneesh",
                "new_password": "password123456",
            },
        )
        assert r_chg.status_code == 200

        # Register project with both Vite (/) and FastAPI (/api)
        r_proj1 = await client.post(
            "/api/admin/projects",
            json={
                "name": "Kratos",
                "slug": "kratos",
                "short_description": "Test",
                "services": [
                    {"name": "frontend", "port": servers["vite_port"], "route_prefix": "/", "strip_prefix": True},
                    {"name": "backend", "port": servers["api_port"], "route_prefix": "/api", "strip_prefix": True},
                ],
            },
        )
        assert r_proj1.status_code == 201

        # Register offline project
        r_proj2 = await client.post(
            "/api/admin/projects",
            json={
                "name": "OfflineApp",
                "slug": "offline-app",
                "short_description": "Offline",
                "services": [
                    {"name": "web", "port": servers["offline_port"], "route_prefix": "/", "strip_prefix": True},
                ],
            },
        )
        assert r_proj2.status_code == 201

        # 1. Longest prefix match: /p/kratos/api/users?page=2 -> FastAPI
        res = await client.get("/p/kratos/api/users?page=2")
        assert res.status_code == 200
        body = res.json()
        assert body["service"] == "dummy-fastapi"
        assert body["page"] == 2
        assert body["x_forwarded_prefix"] == "/p/kratos"
        # Admin session cookie MUST NOT be forwarded
        assert "portal_session" not in body["cookie"]

        # 2. POST body / upload
        res_post = await client.post("/p/kratos/api/upload", content=b"hello-upload")
        assert res_post.status_code == 200
        assert res_post.json() == {"size": 12, "text": "hello-upload"}

        # 3. Redirect Location & Set-Cookie path rewriting
        res_redir = await client.get("/p/kratos/api/redirect-me")
        assert res_redir.status_code == 302
        assert res_redir.headers["location"] == "/p/kratos/dashboard"
        set_cookies = res_redir.headers.get_list("set-cookie")
        assert any("Path=/p/kratos/" in c for c in set_cookies)

        # 4. Streaming response
        res_stream = await client.get("/p/kratos/api/stream")
        assert res_stream.status_code == 200
        assert res_stream.text == "chunk1-chunk2"

        # 5. Vite frontend root
        res_vite = await client.get("/p/kratos/")
        assert res_vite.status_code == 200
        assert "/assets/main.js" in res_vite.text

        # 6. Referer fallback for root-absolute /assets/main.js
        res_asset = await client.get("/assets/main.js", headers={"Referer": f"{base}/p/kratos/"})
        assert res_asset.status_code == 200
        assert "vite ok" in res_asset.text

        # 7. Never apply fallback to /admin or the portal's own /api/*
        res_api_pub_404 = await client.get("/api/public/nonexistent", headers={"Referer": f"{base}/p/kratos/"})
        assert res_api_pub_404.status_code == 404
        res_api_adm_404 = await client.get("/api/admin/nonexistent", headers={"Referer": f"{base}/p/kratos/"})
        assert res_api_adm_404.status_code == 404

        # 7b. Root-absolute app API call (/api/users) DOES fall back to the proxied project
        res_app_api = await client.get("/api/users?page=3", headers={"Referer": f"{base}/p/kratos/"})
        assert res_app_api.status_code == 200
        assert res_app_api.json()["service"] == "dummy-fastapi"
        assert res_app_api.json()["page"] == 3

        # 8. Offline project shows clean offline page, not raw 502
        res_off = await client.get("/p/offline-app/")
        assert res_off.status_code == 503
        assert "Project is currently offline" in res_off.text

        # 9. WebSocket proxy
        ws_url = f"ws://127.0.0.1:{servers['portal_port']}/p/kratos/api/ws"
        async with websockets.connect(ws_url) as ws:
            await ws.send("ping-ws")
            reply = await ws.recv()
            assert reply == "echo:ping-ws"
