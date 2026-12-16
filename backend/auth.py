import base64
import hashlib
import hmac
import json
import time
from datetime import datetime, timedelta, timezone
from typing import Any

import bcrypt
from cryptography.fernet import Fernet, InvalidToken
from fastapi import Cookie, HTTPException, Request, Response, status

from backend.config import settings
from backend.db import get_db

SESSION_COOKIE_NAME = "portal_session"
SESSION_TTL_SECONDS = 60 * 60 * 24  # 24 hours
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def encrypt_secret(plaintext: str) -> str:
    if not plaintext:
        return ""
    f = Fernet(settings.fernet_key)
    return f.encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    if not ciphertext:
        return ""
    f = Fernet(settings.fernet_key)
    try:
        return f.decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return ""


def _sign_payload(payload_b64: str) -> str:
    sig = hmac.new(
        settings.SECRET_KEY.encode("utf-8"),
        payload_b64.encode("utf-8"),
        hashlib.sha256,
    ).digest()
    return base64.urlsafe_b64encode(sig).decode("utf-8")


def create_session_token(username: str) -> str:
    payload = {
        "u": username,
        "exp": int(time.time()) + SESSION_TTL_SECONDS,
    }
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload).encode("utf-8")).decode("utf-8")
    sig = _sign_payload(payload_b64)
    return f"{payload_b64}.{sig}"


def verify_session_token(token: str) -> dict[str, Any] | None:
    if not token or "." not in token:
        return None
    try:
        payload_b64, sig = token.split(".", 1)
        expected_sig = _sign_payload(payload_b64)
        if not hmac.compare_digest(sig, expected_sig):
            return None
        payload = json.loads(base64.urlsafe_b64decode(payload_b64.encode("utf-8")).decode("utf-8"))
        if payload.get("exp", 0) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def set_session_cookie(response: Response, username: str) -> None:
    token = create_session_token(username)
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="strict",
        max_age=SESSION_TTL_SECONDS,
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")


async def get_current_admin(
    request: Request,
    portal_session: str | None = Cookie(default=None),
) -> dict[str, Any]:
    if not portal_session:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    payload = verify_session_token(portal_session)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")

    db = get_db()
    admin_doc = await db.admin.find_one({"_id": "admin_user"})
    if not admin_doc or admin_doc.get("username") != payload.get("u"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session user mismatch")
    return admin_doc


async def require_admin_ready(
    request: Request,
    portal_session: str | None = Cookie(default=None),
) -> dict[str, Any]:
    admin_doc = await get_current_admin(request, portal_session)
    if admin_doc.get("must_change_password", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Credential change required before accessing admin features",
        )
    return admin_doc


def is_locked_out(admin_doc: dict[str, Any]) -> tuple[bool, int]:
    locked_until = admin_doc.get("locked_until")
    if not locked_until:
        return False, 0
    if locked_until.tzinfo is None:
        locked_until = locked_until.replace(tzinfo=timezone.utc)
    now = datetime.now(timezone.utc)
    if locked_until > now:
        remaining = int((locked_until - now).total_seconds())
        return True, max(1, remaining)
    return False, 0


async def record_failed_login(admin_doc: dict[str, Any]) -> tuple[bool, int]:
    db = get_db()
    attempts = int(admin_doc.get("failed_attempts", 0)) + 1
    update: dict[str, Any] = {"failed_attempts": attempts}
    locked = False
    remaining = 0
    if attempts >= MAX_FAILED_ATTEMPTS:
        locked_until = datetime.now(timezone.utc) + timedelta(minutes=LOCKOUT_MINUTES)
        update["locked_until"] = locked_until
        locked = True
        remaining = LOCKOUT_MINUTES * 60
    await db.admin.update_one({"_id": "admin_user"}, {"$set": update})
    return locked, remaining


async def reset_login_attempts() -> None:
    db = get_db()
    await db.admin.update_one(
        {"_id": "admin_user"},
        {"$set": {"failed_attempts": 0, "locked_until": None}},
    )
