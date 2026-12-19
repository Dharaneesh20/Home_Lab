import asyncio
from fastapi import APIRouter, HTTPException, status

from backend.db import get_db
from backend.services.github import get_github_data, get_profile_stats
from backend.services.tunnel import tunnel_manager

router = APIRouter(prefix="/api", tags=["public"])


async def check_tcp_port(port: int, host: str = "127.0.0.1", timeout: float = 0.25) -> bool:
    try:
        _, writer = await asyncio.wait_for(asyncio.open_connection(host, port), timeout=timeout)
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass
        return True
    except Exception:
        return False


async def enrich_project_status(doc: dict) -> dict:
    services = doc.get("services", [])
    ports = [s.get("port") for s in services if isinstance(s.get("port"), int)]
    statuses = await asyncio.gather(*(check_tcp_port(p) for p in ports))
    enriched_services = []
    idx = 0
    for s in services:
        s_copy = dict(s)
        if isinstance(s.get("port"), int):
            s_copy["is_live"] = statuses[idx]
            idx += 1
        else:
            s_copy["is_live"] = False
        enriched_services.append(s_copy)

    is_live = any(s["is_live"] for s in enriched_services) if enriched_services else False
    return {
        "name": doc["name"],
        "slug": doc["slug"],
        "short_description": doc.get("short_description", ""),
        "about": doc.get("about", ""),
        "problem_statement": doc.get("problem_statement", ""),
        "tech_stack": doc.get("tech_stack", []),
        "repo_url": doc.get("repo_url", ""),
        "services": enriched_services,
        "is_live": is_live,
    }


@router.get("/health")
async def health():
    return {"status": "ok"}


@router.get("/public/home")
async def public_home():
    db = get_db()
    settings_doc = await db.settings.find_one({"_id": "global"}) or {}
    cursor = db.projects.find({}).sort("name", 1)
    project_docs = await cursor.to_list(length=200)
    projects = await asyncio.gather(*(enrich_project_status(p) for p in project_docs))
    live_count = sum(1 for p in projects if p["is_live"])

    return {
        "ascii_home": settings_doc.get("ascii_home", ""),
        "ascii_loading": settings_doc.get("ascii_loading", ""),
        "projects": projects,
        "live_count": live_count,
        "total_count": len(projects),
        "tunnel_status": tunnel_manager.get_status()["status"],
    }


@router.get("/public/projects/{slug}")
async def public_project_detail(slug: str):
    db = get_db()
    doc = await db.projects.find_one({"slug": slug})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return await enrich_project_status(doc)


@router.get("/public/projects/{slug}/github")
async def public_project_github(slug: str):
    db = get_db()
    doc = await db.projects.find_one({"slug": slug})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return await get_github_data(doc.get("repo_url", ""))


@router.get("/public/github-profile")
async def public_github_profile():
    return await get_profile_stats()
