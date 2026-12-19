from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, Response, WebSocket, WebSocketDisconnect, status
from pymongo.errors import DuplicateKeyError

from backend.auth import (
    SESSION_COOKIE_NAME,
    clear_session_cookie,
    decrypt_secret,
    encrypt_secret,
    get_current_admin,
    hash_password,
    is_locked_out,
    record_failed_login,
    require_admin_ready,
    reset_login_attempts,
    set_session_cookie,
    verify_password,
    verify_session_token,
)
from backend.db import get_db
from backend.models import (
    ChangeCredentialsRequest,
    LoginRequest,
    ProjectCreate,
    ProjectUpdate,
    SettingsUpdate,
)
from backend.services.github import fetch_and_cache_profile_stats
from backend.services.logs import follow_docker, follow_file, tail_docker, tail_file
from backend.services.telegram import telegram_notifier
from backend.services.tunnel import tunnel_manager

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _serialize_project(doc: dict) -> dict:
    return {
        "name": doc["name"],
        "slug": doc["slug"],
        "short_description": doc.get("short_description", ""),
        "about": doc.get("about", ""),
        "problem_statement": doc.get("problem_statement", ""),
        "tech_stack": doc.get("tech_stack", []),
        "repo_url": doc.get("repo_url", ""),
        "services": doc.get("services", []),
        "created_at": doc.get("created_at"),
        "updated_at": doc.get("updated_at"),
    }


def _mask_token(token: str) -> str:
    if not token:
        return ""
    if len(token) <= 10:
        return "*" * len(token)
    return f"{token[:5]}...{token[-4:]}"


@router.post("/auth/login")
async def admin_login(body: LoginRequest, response: Response):
    db = get_db()
    admin_doc = await db.admin.find_one({"_id": "admin_user"})
    if not admin_doc:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Admin record missing")

    locked, remaining = is_locked_out(admin_doc)
    if locked:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Account locked due to too many failed attempts. Try again in {remaining}s.",
        )

    username_ok = body.username == admin_doc.get("username")
    password_ok = verify_password(body.password, admin_doc.get("password_hash", ""))

    if not (username_ok and password_ok):
        now_locked, lock_secs = await record_failed_login(admin_doc)
        if now_locked:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many failed login attempts. Locked for {lock_secs // 60} minutes.",
            )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    await reset_login_attempts()
    set_session_cookie(response, admin_doc["username"])
    return {
        "authenticated": True,
        "username": admin_doc["username"],
        "must_change_password": bool(admin_doc.get("must_change_password", False)),
    }


@router.post("/auth/logout")
async def admin_logout(response: Response):
    clear_session_cookie(response)
    return {"ok": True}


@router.get("/auth/me")
async def admin_me(admin_doc: dict = Depends(get_current_admin)):
    return {
        "authenticated": True,
        "username": admin_doc["username"],
        "must_change_password": bool(admin_doc.get("must_change_password", False)),
    }


@router.post("/auth/change-credentials")
async def change_credentials(
    body: ChangeCredentialsRequest,
    response: Response,
    admin_doc: dict = Depends(get_current_admin),
):
    if not verify_password(body.current_password, admin_doc.get("password_hash", "")):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Current password is incorrect")

    if body.new_username == "admin" and body.new_password == "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New credentials cannot be the default admin/admin",
        )

    db = get_db()
    new_hash = hash_password(body.new_password)
    await db.admin.update_one(
        {"_id": "admin_user"},
        {
            "$set": {
                "username": body.new_username,
                "password_hash": new_hash,
                "must_change_password": False,
                "failed_attempts": 0,
                "locked_until": None,
            }
        },
    )
    set_session_cookie(response, body.new_username)
    await tunnel_manager.on_credentials_changed()
    return {
        "ok": True,
        "username": body.new_username,
        "must_change_password": False,
    }


@router.get("/ping")
async def admin_ping(_: dict = Depends(require_admin_ready)):
    return {"status": "ready"}


# --- Projects CRUD ---


@router.get("/projects")
async def list_projects(_: dict = Depends(require_admin_ready)):
    db = get_db()
    docs = await db.projects.find({}).sort("name", 1).to_list(length=200)
    return {"projects": [_serialize_project(d) for d in docs]}


@router.post("/projects", status_code=status.HTTP_201_CREATED)
async def create_project(body: ProjectCreate, _: dict = Depends(require_admin_ready)):
    db = get_db()
    now = datetime.now(timezone.utc)
    doc = body.model_dump()
    doc["created_at"] = now
    doc["updated_at"] = now
    try:
        await db.projects.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Project slug already exists")
    return _serialize_project(doc)


@router.put("/projects/{slug}")
async def update_project(slug: str, body: ProjectUpdate, _: dict = Depends(require_admin_ready)):
    db = get_db()
    existing = await db.projects.find_one({"slug": slug})
    if not existing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    update_data = body.model_dump()
    update_data["updated_at"] = datetime.now(timezone.utc)
    try:
        await db.projects.update_one({"slug": slug}, {"$set": update_data})
    except DuplicateKeyError:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Target slug already exists")

    updated = await db.projects.find_one({"slug": update_data["slug"]})
    return _serialize_project(updated)


@router.delete("/projects/{slug}")
async def delete_project(slug: str, _: dict = Depends(require_admin_ready)):
    db = get_db()
    res = await db.projects.delete_one({"slug": slug})
    if res.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return {"ok": True, "deleted_slug": slug}


# --- Settings (Telegram + ASCII Art) ---


@router.get("/settings")
async def get_settings(_: dict = Depends(require_admin_ready)):
    db = get_db()
    doc = await db.settings.find_one({"_id": "global"}) or {}
    enc_token = doc.get("telegram_token_encrypted", "")
    plain_token = decrypt_secret(enc_token) if enc_token else ""
    return {
        "has_telegram_token": bool(plain_token),
        "telegram_token_masked": _mask_token(plain_token),
        "telegram_chat_id": doc.get("telegram_chat_id", ""),
        "ascii_home": doc.get("ascii_home", ""),
        "ascii_loading": doc.get("ascii_loading", ""),
        "tunnel_cron_enabled": bool(doc.get("tunnel_cron_enabled", False)),
        "tunnel_cron_time": doc.get("tunnel_cron_time", "04:00"),
        "tunnel_notify_delay_seconds": int(doc.get("tunnel_notify_delay_seconds", 15)),
        "github_username": doc.get("github_username", "Dharaneesh20"),
        "github_sync_enabled": bool(doc.get("github_sync_enabled", True)),
        "github_sync_interval_minutes": int(doc.get("github_sync_interval_minutes", 60)),
    }


@router.put("/settings")
async def update_settings(body: SettingsUpdate, admin_doc: dict = Depends(require_admin_ready)):
    db = get_db()
    updates: dict = {}
    if body.telegram_bot_token is not None:
        token_val = body.telegram_bot_token.strip()
        updates["telegram_token_encrypted"] = encrypt_secret(token_val) if token_val else ""
    if body.telegram_chat_id is not None:
        updates["telegram_chat_id"] = body.telegram_chat_id.strip()
    if body.ascii_home is not None:
        updates["ascii_home"] = body.ascii_home
    if body.ascii_loading is not None:
        updates["ascii_loading"] = body.ascii_loading
    if body.tunnel_cron_enabled is not None:
        updates["tunnel_cron_enabled"] = body.tunnel_cron_enabled
    if body.tunnel_cron_time is not None:
        updates["tunnel_cron_time"] = body.tunnel_cron_time
    if body.tunnel_notify_delay_seconds is not None:
        updates["tunnel_notify_delay_seconds"] = body.tunnel_notify_delay_seconds
    if body.github_username is not None:
        updates["github_username"] = body.github_username.strip() or "Dharaneesh20"
    if body.github_sync_enabled is not None:
        updates["github_sync_enabled"] = body.github_sync_enabled
    if body.github_sync_interval_minutes is not None:
        updates["github_sync_interval_minutes"] = body.github_sync_interval_minutes

    if updates:
        await db.settings.update_one({"_id": "global"}, {"$set": updates}, upsert=True)

    return await get_settings(admin_doc)


@router.post("/telegram/test")
async def test_telegram(_: dict = Depends(require_admin_ready)):
    ok, detail = await telegram_notifier.send_message_with_detail(
        "Dharaneesh20's Self Hosting: Test notification succeeded!"
    )
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=detail,
        )
    return {"ok": True}


@router.post("/github-profile/sync")
async def sync_github_profile_now(_: dict = Depends(require_admin_ready)):
    db = get_db()
    doc = await db.settings.find_one({"_id": "global"}) or {}
    username = (doc.get("github_username") or "Dharaneesh20").strip()
    return await fetch_and_cache_profile_stats(username)


# --- Tunnel Management ---


@router.get("/tunnel")
async def get_tunnel_status(_: dict = Depends(require_admin_ready)):
    return tunnel_manager.get_status()


@router.post("/tunnel/restart")
async def restart_tunnel(_: dict = Depends(require_admin_ready)):
    await tunnel_manager.restart(reason="manual")
    return tunnel_manager.get_status()


@router.post("/tunnel/stop")
async def stop_tunnel(_: dict = Depends(require_admin_ready)):
    await tunnel_manager.stop()
    return tunnel_manager.get_status()


@router.get("/tunnel/logs")
async def fetch_tunnel_logs(
    lines: int = Query(default=100, ge=1, le=500),
    _: dict = Depends(require_admin_ready),
):
    return {"lines": tunnel_manager.get_recent_logs(lines)}


@router.websocket("/tunnel/logs/ws")
async def stream_tunnel_logs_ws(
    websocket: WebSocket,
    lines: int = Query(default=100, ge=1, le=500),
):
    token = websocket.cookies.get(SESSION_COOKIE_NAME)
    payload = verify_session_token(token or "")
    if not payload:
        await websocket.close(code=1008)
        return

    db = get_db()
    admin_doc = await db.admin.find_one({"_id": "admin_user"})
    if not admin_doc or admin_doc.get("username") != payload.get("u") or admin_doc.get("must_change_password"):
        await websocket.close(code=1008)
        return

    await websocket.accept()
    q = tunnel_manager.subscribe_logs()
    try:
        snapshot = tunnel_manager.get_recent_logs(lines)
        await websocket.send_json({"type": "snapshot", "lines": snapshot})
        while True:
            line = await q.get()
            await websocket.send_json({"type": "line", "line": line})
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        tunnel_manager.unsubscribe_logs(q)
        try:
            await websocket.close()
        except Exception:
            pass


# --- Logs (On-demand + Live WebSocket) ---


async def _resolve_log_source(slug: str, service_name: str) -> tuple[str, str]:
    db = get_db()
    project = await db.projects.find_one({"slug": slug})
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    for svc in project.get("services", []):
        if svc.get("name") == service_name:
            ls = svc.get("log_source") or {}
            source_type = ls.get("type", "file")
            target = (ls.get("target") or "").strip()
            if not target:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Log source target is empty")
            return source_type, target
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found")


@router.get("/logs/{slug}/{service_name}")
async def fetch_logs(
    slug: str,
    service_name: str,
    lines: int = Query(default=100, ge=1, le=5000),
    _: dict = Depends(require_admin_ready),
):
    source_type, target = await _resolve_log_source(slug, service_name)
    try:
        if source_type == "docker":
            log_lines = await tail_docker(target, lines)
        else:
            log_lines = await tail_file(target, lines)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    return {
        "lines": log_lines,
        "source_type": source_type,
        "target": target,
    }


@router.websocket("/logs/{slug}/{service_name}/ws")
async def stream_logs_ws(
    websocket: WebSocket,
    slug: str,
    service_name: str,
    lines: int = Query(default=100, ge=1, le=5000),
):
    token = websocket.cookies.get(SESSION_COOKIE_NAME)
    payload = verify_session_token(token or "")
    if not payload:
        await websocket.close(code=1008)
        return

    db = get_db()
    admin_doc = await db.admin.find_one({"_id": "admin_user"})
    if not admin_doc or admin_doc.get("username") != payload.get("u") or admin_doc.get("must_change_password"):
        await websocket.close(code=1008)
        return

    try:
        source_type, target = await _resolve_log_source(slug, service_name)
    except HTTPException:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    try:
        if source_type == "docker":
            snapshot = await tail_docker(target, lines)
        else:
            snapshot = await tail_file(target, lines)
        await websocket.send_json({"type": "snapshot", "lines": snapshot})

        stream = follow_docker(target) if source_type == "docker" else follow_file(target)
        async for line in stream:
            await websocket.send_json({"type": "line", "line": line})
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        try:
            await websocket.send_json({"type": "error", "detail": str(exc)})
        except Exception:
            pass
    finally:
        try:
            await websocket.close()
        except Exception:
            pass
