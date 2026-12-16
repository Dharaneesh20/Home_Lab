import asyncio
import json
import os
import socket
import threading
import time

import pymongo
import pytest
import websockets
import uvicorn
from httpx import AsyncClient

os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:27018"
os.environ["MONGODB_DB"] = "test_dharaneesh20_phase7"

from backend.main import app as portal_app
from backend.services.logs import tail_file_sync


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_tail_file_from_end(tmp_path):
    log_file = tmp_path / "app.log"
    with open(log_file, "w", encoding="utf-8") as f:
        for i in range(5000):
            f.write(f"line-{i}\n")

    lines = tail_file_sync(str(log_file), 5)
    assert lines == ["line-4995", "line-4996", "line-4997", "line-4998", "line-4999"]


@pytest.mark.asyncio
async def test_logs_rest_and_websocket(tmp_path):
    os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:27018"
    os.environ["MONGODB_DB"] = "test_dharaneesh20_phase7"
    mc = pymongo.MongoClient("mongodb://127.0.0.1:27018")
    mc.drop_database("test_dharaneesh20_phase7")
    mc.close()

    log_file = tmp_path / "service.log"
    log_file.write_text("boot line 1\nboot line 2\n", encoding="utf-8")

    port = _free_port()
    config = uvicorn.Config(portal_app, host="127.0.0.1", port=port, log_level="error")
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    for _ in range(50):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) == 0:
                break
        time.sleep(0.05)

    try:
        base = f"http://127.0.0.1:{port}"
        async with AsyncClient(base_url=base) as client:
            await client.post("/api/admin/auth/login", json={"username": "admin", "password": "admin"})
            await client.post(
                "/api/admin/auth/change-credentials",
                json={
                    "current_password": "admin",
                    "new_username": "dharaneesh",
                    "new_password": "password123456",
                },
            )
            await client.post(
                "/api/admin/projects",
                json={
                    "name": "LoggerApp",
                    "slug": "logger-app",
                    "services": [
                        {
                            "name": "api",
                            "port": 9999,
                            "route_prefix": "/",
                            "strip_prefix": True,
                            "log_source": {"type": "file", "target": str(log_file)},
                        }
                    ],
                },
            )

            # On-demand fetch
            res = await client.get("/api/admin/logs/logger-app/api?lines=1")
            assert res.status_code == 200
            assert res.json()["lines"] == ["boot line 2"]

            cookie_val = client.cookies.get("portal_session")
            ws_url = f"ws://127.0.0.1:{port}/api/admin/logs/logger-app/api/ws?lines=2"
            async with websockets.connect(
                ws_url,
                additional_headers={"Cookie": f"portal_session={cookie_val}"},
            ) as ws:
                snap = json.loads(await ws.recv())
                assert snap["type"] == "snapshot"
                assert snap["lines"] == ["boot line 1", "boot line 2"]

                # Append a new line and receive it live
                with open(log_file, "a", encoding="utf-8") as f:
                    f.write("live line 3\n")
                    f.flush()

                live_msg = json.loads(await asyncio.wait_for(ws.recv(), timeout=3.0))
                assert live_msg == {"type": "line", "line": "live line 3"}
    finally:
        server.should_exit = True
        thread.join(timeout=3)
