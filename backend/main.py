from contextlib import asynccontextmanager
from pathlib import Path
import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, Response

from backend.config import settings
from backend.db import close_db, connect_db
from backend.routes import admin, proxy, public
from backend.routes.proxy import (
    _extract_slug_from_referer,
    close_proxy_client,
    get_proxy_client,
    proxy_http_request,
)
from backend.services.github import github_sync_manager
from backend.services.telegram import telegram_notifier
from backend.services.tunnel import tunnel_manager

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    await tunnel_manager.startup()
    github_sync_manager.start()
    try:
        yield
    finally:
        await github_sync_manager.stop()
        await tunnel_manager.shutdown()
        await telegram_notifier.stop()
        await close_proxy_client()
        await close_db()


app = FastAPI(title="Dharaneesh20's Self Hosting", lifespan=lifespan)

app.include_router(public.router)
app.include_router(admin.router)
app.include_router(proxy.router)


async def _proxy_to_next_frontend(request: Request) -> Response | None:
    if not settings.NEXT_FRONTEND_URL:
        return None
    target = settings.NEXT_FRONTEND_URL.rstrip("/") + request.url.path
    if request.url.query:
        target += "?" + request.url.query
    headers = {
        k: v
        for k, v in request.headers.items()
        if k.lower() not in ("host", "content-length", "connection")
    }
    try:
        client = get_proxy_client()
        upstream = await client.request(
            method=request.method,
            url=target,
            headers=headers,
            content=await request.body() if request.method not in ("GET", "HEAD") else None,
        )
        excluded = {"content-encoding", "transfer-encoding", "content-length", "connection"}
        resp_headers = [(k, v) for k, v in upstream.headers.multi_items() if k.lower() not in excluded]
        resp = Response(
            content=upstream.content,
            status_code=upstream.status_code,
            media_type=upstream.headers.get("content-type"),
        )
        for k, v in resp_headers:
            resp.headers.append(k, v)
        return resp
    except (httpx.ConnectError, httpx.ConnectTimeout, OSError):
        return None


def _serve_index():
    index_file = FRONTEND_DIST / "index.html"
    if index_file.exists():
        return FileResponse(str(index_file))
    return {"message": "Portal API running. Frontend not built yet."}


@app.get("/")
@app.get("/projects/{slug:path}")
@app.get("/admin")
@app.get("/admin/{rest:path}")
@app.get("/_next/{rest:path}")
async def serve_spa(request: Request, slug: str = "", rest: str = ""):
    proxied = await _proxy_to_next_frontend(request)
    if proxied is not None:
        return proxied
    if request.url.path.startswith("/_next/"):
        raise HTTPException(status_code=404, detail="Not found")
    return _serve_index()


@app.api_route(
    "/{full_path:path}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
)
async def fallback_or_static(request: Request, full_path: str):
    # Never apply fallback to /admin or the portal's own /api (/api/health, /api/public/*, /api/admin/*)
    if (
        full_path == "admin"
        or full_path.startswith("admin/")
        or full_path == "api"
        or full_path == "api/health"
        or full_path == "api/public"
        or full_path.startswith("api/public/")
        or full_path == "api/admin"
        or full_path.startswith("api/admin/")
        or full_path == "p"
        or full_path.startswith("p/")
    ):
        raise HTTPException(status_code=404, detail="Not found")

    # 1. Referer-based fallback for root-absolute paths (e.g. /assets/main.js)
    ref_slug = _extract_slug_from_referer(request.headers.get("referer", ""))
    if ref_slug:
        return await proxy_http_request(request, ref_slug, "/" + full_path)

    # 2. Portal's own built static files (e.g. /assets/index-xxx.js)
    if FRONTEND_DIST.exists() and full_path:
        dist_root = FRONTEND_DIST.resolve()
        candidate = (dist_root / full_path).resolve()
        if str(candidate).startswith(str(dist_root)) and candidate.is_file():
            return FileResponse(str(candidate))

    # 3. active_project cookie fallback
    cookie_slug = request.cookies.get("active_project", "").strip()
    if cookie_slug:
        return await proxy_http_request(request, cookie_slug, "/" + full_path)

    raise HTTPException(status_code=404, detail="Not found")
