import asyncio
from collections import deque
import contextlib
from datetime import datetime
import re
import socket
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
        self._op_lock = asyncio.Lock()
        self._supervisor_task: asyncio.Task | None = None
        self._health_task: asyncio.Task | None = None
        self._cron_task: asyncio.Task | None = None
        self._last_cron_date: str | None = None
        self._pending_reason: str = "startup"
        self._log_buffer: deque[str] = deque(maxlen=500)
        self._log_subscribers: set[asyncio.Queue[str]] = set()

    def get_recent_logs(self, n: int = 100) -> list[str]:
        if n <= 0:
            return []
        return list(self._log_buffer)[-n:]

    def subscribe_logs(self) -> asyncio.Queue[str]:
        q: asyncio.Queue[str] = asyncio.Queue(maxsize=200)
        self._log_subscribers.add(q)
        return q

    def unsubscribe_logs(self, q: asyncio.Queue[str]) -> None:
        self._log_subscribers.discard(q)

    def _emit_log(self, line: str) -> None:
        self._log_buffer.append(line)
        for q in list(self._log_subscribers):
            if q.full():
                with contextlib.suppress(asyncio.QueueEmpty):
                    q.get_nowait()
            with contextlib.suppress(asyncio.QueueFull):
                q.put_nowait(line)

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
        self._ensure_cron_loop()
        await self.start(reason="startup")

    async def on_credentials_changed(self) -> None:
        self._ensure_cron_loop()
        if self._status in ("stopped", "blocked"):
            await self.start(reason="startup")

    def _ensure_cron_loop(self) -> None:
        if self._cron_task is None or self._cron_task.done():
            self._cron_task = asyncio.create_task(self._cron_loop())

    async def shutdown(self) -> None:
        if self._cron_task and not self._cron_task.done():
            self._cron_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._cron_task
        await self.stop()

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
        async with self._op_lock:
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

    async def _check_dns_ready(self) -> bool:
        try:
            await asyncio.to_thread(socket.getaddrinfo, "api.trycloudflare.com", 443)
            return True
        except Exception:
            return False

    async def _spawn_and_watch(self, reason: str) -> bool:
        self._status = "starting"
        self._url = None
        self._started_at = None
        self._last_error = None
        rate_limited = False

        if not await self._check_dns_ready():
            self._status = "error"
            self._last_error = "DNS lookup failed for api.trycloudflare.com (network/DNS unavailable)"
            self._emit_log(f"[portal] {self._last_error}")
            return False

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
            return False
        except Exception as exc:
            self._status = "error"
            self._last_error = str(exc)
            return False

        url_found = False
        assert proc.stdout is not None
        while self._should_run:
            line_bytes = await proc.stdout.readline()
            if not line_bytes:
                break
            line = line_bytes.decode("utf-8", errors="replace")
            clean_line = line.rstrip("\r\n")
            if clean_line:
                self._emit_log(clean_line)
            lower = clean_line.lower()
            if "429" in lower or "too many requests" in lower or "rate limit" in lower or "failed to request quick tunnel" in lower:
                rate_limited = True
            if " ERR " in line or "failed to request quick tunnel" in lower:
                self._last_error = clean_line[:300]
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
        return rate_limited

    async def _get_notify_delay(self) -> int:
        try:
            db = get_db()
            doc = await db.settings.find_one({"_id": "global"}) or {}
            delay = int(doc.get("tunnel_notify_delay_seconds", 15))
            return max(5, min(120, delay))
        except Exception:
            return 15

    async def _wait_and_notify(self, public_url: str, reason: str) -> None:
        health_url = f"{public_url}/api/health"
        reachable = False
        # Wait configured wake-up/propagation delay (5-120s) before probing & sending Telegram URL
        delay = await self._get_notify_delay()
        await asyncio.sleep(delay)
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

    async def _cron_loop(self) -> None:
        while True:
            await asyncio.sleep(20)
            try:
                if not await self._is_admin_ready():
                    continue
                db = get_db()
                doc = await db.settings.find_one({"_id": "global"}) or {}
                if not doc.get("tunnel_cron_enabled", False):
                    continue
                target_time = (doc.get("tunnel_cron_time") or "04:00").strip()
                now = datetime.now()
                today = now.strftime("%Y-%m-%d")
                current_hhmm = now.strftime("%H:%M")
                if current_hhmm == target_time and self._last_cron_date != today:
                    self._last_cron_date = today
                    await self.restart(reason="scheduled cron")
            except asyncio.CancelledError:
                raise
            except Exception:
                pass

    async def _supervisor_loop(self) -> None:
        while self._should_run:
            reason = self._pending_reason
            self._pending_reason = "crash"
            rate_limited = await self._spawn_and_watch(reason)
            if not self._should_run:
                break
            self._status = "error"
            self._url = None
            self._started_at = None
            self._restart_count += 1
            if rate_limited and self._backoff_seconds < 60:
                self._backoff_seconds = 60
            delay = self._backoff_seconds
            self._backoff_seconds = min(300, self._backoff_seconds * 2)
            self._emit_log(f"[portal] Tunnel stopped; retrying in {delay}s...")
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
