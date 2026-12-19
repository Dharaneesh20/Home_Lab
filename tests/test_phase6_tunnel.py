import asyncio
import os
import sys
from unittest.mock import AsyncMock, patch

import pytest
import pytest_asyncio

os.environ["MONGODB_URI"] = "mongodb://127.0.0.1:27018"
os.environ["MONGODB_DB"] = "test_dharaneesh20_phase6"

from backend.db import close_db, connect_db, get_db
from backend.services.telegram import TelegramNotifier
from backend.services.tunnel import TunnelManager


@pytest_asyncio.fixture
async def db_setup():
    await connect_db()
    db = get_db()
    await db.admin.delete_many({})
    await db.settings.delete_many({})
    await close_db()
    await connect_db()
    yield
    await close_db()


@pytest.mark.asyncio
async def test_tunnel_blocked_until_password_changed(db_setup):
    tm = TunnelManager()
    await tm.startup()
    assert tm.get_status()["status"] == "blocked"
    await tm.stop()


@pytest.mark.asyncio
async def test_tunnel_parses_url_and_notifies(db_setup, tmp_path):
    db = get_db()
    await db.admin.update_one({"_id": "admin_user"}, {"$set": {"must_change_password": False}})

    # Fake cloudflared script that prints a trycloudflare URL and stays alive
    fake_cf = tmp_path / "fake_cloudflared.py"
    fake_cf.write_text(
        "import sys, time\n"
        "print('2026-12-17T00:00:00Z INF +-----------------------------------+', flush=True)\n"
        "print('2026-12-17T00:00:00Z INF |  https://demo-tunnel-99.trycloudflare.com  |', flush=True)\n"
        "time.sleep(30)\n"
    )

    tm = TunnelManager()
    with (
        patch("backend.services.tunnel.settings.CLOUDFLARED_PATH", sys.executable),
        patch("backend.services.tunnel.telegram_notifier.send_tunnel_notification", new=AsyncMock()) as mock_tg,
        patch.object(tm, "_check_dns_ready", new=AsyncMock(return_value=True)),
        patch.object(tm, "_wait_and_notify", new=AsyncMock()) as mock_wait,
    ):
        # Override _spawn_and_watch args via create_subprocess_exec wrapper
        orig_exec = asyncio.create_subprocess_exec

        async def fake_exec(*args, **kwargs):
            return await orig_exec(sys.executable, str(fake_cf), **kwargs)

        with patch("asyncio.create_subprocess_exec", side_effect=fake_exec):
            await tm.start(reason="startup")
            for _ in range(30):
                if tm.get_status()["status"] == "running":
                    break
                await asyncio.sleep(0.05)

            st = tm.get_status()
            assert st["status"] == "running"
            assert st["url"] == "https://demo-tunnel-99.trycloudflare.com"
            assert mock_wait.called
            await tm.stop()
            assert tm.get_status()["status"] == "stopped"


@pytest.mark.asyncio
async def test_telegram_queues_latest_message_on_failure(db_setup):
    tn = TelegramNotifier()
    with patch.object(tn, "send_message", new=AsyncMock(return_value=False)):
        await tn.send_or_queue("first url")
        await tn.send_or_queue("second url")
        assert tn.queued_count == 1
        assert tn._latest_queued_message == "second url"
    await tn.stop()
