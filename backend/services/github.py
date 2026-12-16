import re
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

from backend.config import settings
from backend.db import get_db

CACHE_TTL = timedelta(hours=1)


def parse_github_repo(repo_url: str) -> str | None:
    if not repo_url:
        return None
    m = re.search(r"github\.com[:/]([^/]+)/([^/\s#?]+)", repo_url.strip())
    if not m:
        return None
    owner = m.group(1)
    repo = m.group(2)
    if repo.endswith(".git"):
        repo = repo[:-4]
    return f"{owner}/{repo}"


async def get_github_data(repo_url: str) -> dict[str, Any]:
    repo = parse_github_repo(repo_url)
    if not repo:
        return {
            "repo": "",
            "commits": [],
            "contributors": [],
            "fetched_at": None,
            "stale": False,
            "error": "Invalid GitHub repository URL",
        }

    db = get_db()
    cached = await db.github_cache.find_one({"repo": repo})
    now = datetime.now(timezone.utc)

    if cached and cached.get("fetched_at"):
        fetched_at = cached["fetched_at"]
        if fetched_at.tzinfo is None:
            fetched_at = fetched_at.replace(tzinfo=timezone.utc)
        if now - fetched_at < CACHE_TTL:
            return {
                "repo": repo,
                "commits": cached.get("commits", []),
                "contributors": cached.get("contributors", []),
                "fetched_at": fetched_at.isoformat(),
                "stale": False,
                "error": None,
            }

    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "dharaneesh20-self-hosting",
    }
    if settings.GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {settings.GITHUB_TOKEN}"

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            branches_resp, commits_resp, contrib_resp = await _fetch_all(client, repo, headers)

        if commits_resp.status_code in (403, 429) or contrib_resp.status_code in (403, 429):
            raise RuntimeError("GitHub API rate limit exceeded")

        if commits_resp.status_code >= 400:
            raise RuntimeError(f"GitHub API returned {commits_resp.status_code}")

        branch_map: dict[str, list[str]] = {}
        if branches_resp.status_code == 200:
            for b in branches_resp.json():
                sha = (b.get("commit") or {}).get("sha")
                name = b.get("name")
                if sha and name:
                    branch_map.setdefault(sha, []).append(name)

        commits = []
        for c in commits_resp.json():
            sha = c.get("sha", "")
            commit_obj = c.get("commit") or {}
            author_obj = commit_obj.get("author") or {}
            msg_full = commit_obj.get("message") or ""
            msg_first = msg_full.splitlines()[0] if msg_full else ""
            parents = [p.get("sha") for p in (c.get("parents") or []) if p.get("sha")]
            commits.append({
                "sha": sha,
                "short_sha": sha[:7],
                "message": msg_first,
                "author": author_obj.get("name") or (c.get("author") or {}).get("login") or "Unknown",
                "date": author_obj.get("date") or "",
                "parents": parents,
                "branches": branch_map.get(sha, []),
            })

        contributors = []
        if contrib_resp.status_code == 200:
            for u in contrib_resp.json():
                if not isinstance(u, dict):
                    continue
                contributors.append({
                    "login": u.get("login", "unknown"),
                    "avatar_url": u.get("avatar_url", ""),
                    "html_url": u.get("html_url", ""),
                    "contributions": u.get("contributions", 0),
                })

        await db.github_cache.update_one(
            {"repo": repo},
            {
                "$set": {
                    "repo": repo,
                    "commits": commits,
                    "contributors": contributors,
                    "fetched_at": now,
                }
            },
            upsert=True,
        )

        return {
            "repo": repo,
            "commits": commits,
            "contributors": contributors,
            "fetched_at": now.isoformat(),
            "stale": False,
            "error": None,
        }
    except Exception as exc:
        if cached:
            fetched_at = cached.get("fetched_at")
            iso = fetched_at.isoformat() if isinstance(fetched_at, datetime) else None
            return {
                "repo": repo,
                "commits": cached.get("commits", []),
                "contributors": cached.get("contributors", []),
                "fetched_at": iso,
                "stale": True,
                "error": str(exc),
            }
        return {
            "repo": repo,
            "commits": [],
            "contributors": [],
            "fetched_at": None,
            "stale": False,
            "error": str(exc),
        }


async def _fetch_all(client: httpx.AsyncClient, repo: str, headers: dict[str, str]):
    import asyncio

    return await asyncio.gather(
        client.get(f"https://api.github.com/repos/{repo}/branches?per_page=10", headers=headers),
        client.get(f"https://api.github.com/repos/{repo}/commits?per_page=40", headers=headers),
        client.get(f"https://api.github.com/repos/{repo}/contributors?per_page=30", headers=headers),
    )
