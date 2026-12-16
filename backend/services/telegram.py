import asyncio
from datetime import datetime, timezone
import httpx

from backend.auth import decrypt_secret
from backend.db import get_db


class TelegramNotifier:
    def __init__(self) -> None:
        self._latest_queued_message: str | None = None
        self._retry_task: asyncio.Task | None = None
        self._lock = asyncio.Lock()

    async def _get_config(self) -> tuple[str, str]:
        db = get_db()
        doc = await db.settings.find_one({"_id": "global"}) or {}
        enc = doc.get("telegram_token_encrypted", "")
        token = decrypt_secret(enc) if enc else ""
        chat_id = doc.get("telegram_chat_id", "").strip()
        return token, chat_id

    async def send_message(self, text: str) -> bool:
        ok, _ = await self.send_message_with_detail(text)
        return ok

    async def send_message_with_detail(self, text: str) -> tuple[bool, str]:
        token, chat_id = await self._get_config()
        if not token or not chat_id:
            return False, "Bot token or Chat ID is missing."

        url = f"https://api.telegram.org/bot{token}/sendMessage"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, json={"chat_id": chat_id, "text": text})
                if resp.status_code == 200:
                    return True, "OK"
                try:
                    desc = resp.json().get("description") or resp.text
                except Exception:
                    desc = resp.text
                return False, f"Telegram API error ({resp.status_code}): {desc}"
        except Exception as exc:
            return False, str(exc)

    async def send_or_queue(self, text: str) -> None:
        async with self._lock:
            ok = await self.send_message(text)
            if ok:
                self._latest_queued_message = None
            else:
                self._latest_queued_message = text
                self._ensure_retry_loop()

    def _ensure_retry_loop(self) -> None:
        if self._retry_task is None or self._retry_task.done():
            self._retry_task = asyncio.create_task(self._retry_loop())

    async def _retry_loop(self) -> None:
        while self._latest_queued_message is not None:
            await asyncio.sleep(30)
            async with self._lock:
                msg = self._latest_queued_message
                if msg is None:
                    break
                ok = await self.send_message(msg)
                if ok:
                    self._latest_queued_message = None
                    break

    @property
    def queued_count(self) -> int:
        return 1 if self._latest_queued_message is not None else 0

    async def send_tunnel_notification(self, public_url: str, reason: str) -> None:
        ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        msg = (
            f"Dharaneesh20's Self Hosting\n"
            f"Tunnel URL: {public_url}\n"
            f"Timestamp: {ts}\n"
            f"Reason: {reason}"
        )
        await self.send_or_queue(msg)

    async def stop(self) -> None:
        if self._retry_task and not self._retry_task.done():
            self._retry_task.cancel()
            try:
                await self._retry_task
            except asyncio.CancelledError:
                pass


telegram_notifier = TelegramNotifier()
