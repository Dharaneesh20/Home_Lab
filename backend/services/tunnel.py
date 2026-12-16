import asyncio
import contextlib
import re
import time
from typing import Literal

import httpx

from backend.config import settings
from backend.db import get_db
from backend.services.telegram import telegram_notifier

TUNNEL_URL_RE = re.compile(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com")
TunnelState = Literal["stopped", "starting", "running", "error", "blocked"]


class TunnelManager:
    def __init__(self) -> None:
        self._process: asyncio.subprocess.Process | None = None
        self._status: TunnelState = "stopped"
        self._url: str | None = None
        self._started_at: float | None = None
        self._last_error: str | None = None
        self._restart_count: int = 0
        self._backoff_seconds: int = 5
        self._should_run: bool = False
        self._lock = asyncio.Lock()
        self._supervisor_task: asyncio.Task | None = None
        self._health_task: asyncio.Task | None = None
        self._pending_reason: str = "startup"

    def get_status(self) -> dict:
        uptime = int(time.monotonic() - self._started_at) if self._started_at and self._status == "running" else 0
        return {
            "status": self._status,
            "url": self._url,
            "uptime_seconds": uptime,
            "last_error": self._last_error,
            "restart_count": self._restart_count,
            "queued_notifications": telegram_notifier.queued_count,
        }

    async def _is_admin_ready(self) -> bool:
        db = get_db()
        admin_doc = await db.admin.find_one({"_id": "admin_user"})
        if not admin_doc:
            return False
        return not bool(admin_doc.get("must_change_password", True))

    async def startup(self) -> None:
        if not await self._is_admin_ready():
            self._status = "blocked"
            return
        await self.start(reason="startup")

    async def on_credentials_changed(self) -> None:
        if self._status in ("stopped", "blocked"):
            await self.start(reason="startup")

    async def start(self, reason: str = "startup") -> None:
        if not await self._is_admin_ready():
            self._status = "blocked"
            return
        async with self._lock:
            self._should_run = True
            self._pending_reason = reason
            if self._supervisor_task is None or self._supervisor_task.done():
                self._supervisor_task = asyncio.create_task(self._supervisor_loop())
            if self._health_task is None or self._health_task.done():
                self._health_task = asyncio.create_task(self._health_loop())

    async def stop(self) -> None:
        async with self._lock:
            self._should_run = False
            if self._health_task and not self._health_task.done():
                self._health_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await self._health_task
            if self._supervisor_task and not self._supervisor_task.done():
                self._supervisor_task.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await self._supervisor_task
            await self._kill_process()
            self._status = "stopped"
            self._url = None
            self._started_at = None

    async def restart(self, reason: str = "manual") -> None:
        await self.stop()
        self._backoff_seconds = 5
        await self.start(reason=reason)

    async def _kill_process(self) -> None:
        proc = self._process
        self._process = None
        if proc is None:
            return
        if proc.returncode is None:
            try:
                proc.terminate()
                await asyncio.wait_for(proc.wait(), timeout=5.0)
            except asyncio.TimeoutError:
                try:
                    proc.kill()
                    await proc.wait()
                except Exception:
                    pass
            except Exception:
                pass

    async def _spawn_and_watch(self, reason: str) -> None:
        self._status = "starting"
        self._url = None
        self._started_at = None
        self._last_error = None

        try:
            proc = await asyncio.create_subprocess_exec(
                settings.CLOUDFLARED_PATH,
                "tunnel",
                "--protocol",
                "http2",
                "--url",
                f"http://127.0.0.1:{settings.PORTAL_PORT}",
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.STDOUT,
            )
            self._process = proc
        except FileNotFoundError:
            self._status = "error"
            self._last_error = f"cloudflared binary not found at '{settings.CLOUDFLARED_PATH}'"
            return
        except Exception as exc:
            self._status = "error"
            self._last_error = str(exc)
            return

        url_found = False
        assert proc.stdout is not None
        while self._should_run:
            line_bytes = await proc.stdout.readline()
            if not line_bytes:
                break
            line = line_bytes.decode("utf-8", errors="replace")
            if " ERR " in line:
                self._last_error = line.strip()[:300]
            if not url_found:
                m = TUNNEL_URL_RE.search(line)
                if m:
                    url_found = True
                    new_url = m.group(0)
                    self._url = new_url
                    self._status = "running"
                    self._started_at = time.monotonic()
                    self._backoff_seconds = 5
                    asyncio.create_task(self._wait_and_notify(new_url, reason))

        await proc.wait()
        if self._process is proc:
            self._process = None

    async def _wait_and_notify(self, public_url: str, reason: str) -> None:
        health_url = f"{public_url}/api/health"
        reachable = False
        # Allow a few seconds for trycloudflare.com DNS propagation before first probe
        await asyncio.sleep(5)
        async with httpx.AsyncClient(timeout=5.0) as client:
            for _ in range(15):
                if not self._should_run or self._url != public_url:
                    return
                try:
                    resp = await client.get(health_url)
                    if resp.status_code == 200:
                        reachable = True
                        break
                except Exception:
                    pass
                await asyncio.sleep(2)
        if reachable or (self._should_run and self._url == public_url):
            await telegram_notifier.send_tunnel_notification(public_url, reason)

    async def _supervisor_loop(self) -> None:
        while self._should_run:
            reason = self._pending_reason
            self._pending_reason = "crash"
            await self._spawn_and_watch(reason)
            if not self._should_run:
                break
            self._status = "error"
            self._url = None
            self._started_at = None
            self._restart_count += 1
            delay = self._backoff_seconds
            self._backoff_seconds = min(300, self._backoff_seconds * 2)
            await asyncio.sleep(delay)

    async def _health_loop(self) -> None:
        consecutive_failures = 0
        while self._should_run:
            await asyncio.sleep(60)
            if not self._should_run:
                break
            if self._status != "running" or not self._url:
                consecutive_failures = 0
                continue
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    resp = await client.get(f"{self._url}/api/health")
                    if resp.status_code == 200:
                        consecutive_failures = 0
                    else:
                        consecutive_failures += 1
            except Exception:
                consecutive_failures += 1

            if consecutive_failures >= 3:
                consecutive_failures = 0
                self._last_error = "Tunnel health check failed 3 times in a row"
                self._pending_reason = "health failure"
                await self._kill_process()


tunnel_manager = TunnelManager()
