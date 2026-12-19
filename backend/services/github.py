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


def _parse_contributions_html(html: str) -> dict[str, Any]:
    # Extract cell id -> count from <tool-tip ... for="id">N contributions on ...</tool-tip>
    tip_counts: dict[str, int] = {}
    for m in re.finditer(r'<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)</tool-tip>', html):
        cid, text = m.group(1), m.group(2).strip()
        num_m = re.match(r"^(\d+)\s+contribution", text)
        tip_counts[cid] = int(num_m.group(1)) if num_m else 0

    cells: list[dict[str, Any]] = []
    for m in re.finditer(r"<td\b([^>]*)>", html):
        attrs = m.group(1)
        date_m = re.search(r'data-date="(\d{4}-\d{2}-\d{2})"', attrs)
        level_m = re.search(r'data-level="(\d)"', attrs)
        id_m = re.search(r'id="([^"]+)"', attrs)
        if not date_m or not level_m:
            continue
        date_str = date_m.group(1)
        level = int(level_m.group(1))
        cid = id_m.group(1) if id_m else ""
        count = tip_counts.get(cid, level)
        cells.append({"date": date_str, "level": level, "count": count})

    cells.sort(key=lambda c: c["date"])

    total_m = re.search(r"([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year", html)
    if total_m:
        total_contributions = int(total_m.group(1).replace(",", ""))
    else:
        total_contributions = sum(c["count"] for c in cells)

    # Compute streaks
    longest = 0
    longest_start = None
    longest_end = None
    cur_len = 0
    cur_start = None
    for c in cells:
        if c["count"] > 0 or c["level"] > 0:
            if cur_len == 0:
                cur_start = c["date"]
            cur_len += 1
            if cur_len > longest:
                longest = cur_len
                longest_start = cur_start
                longest_end = c["date"]
        else:
            cur_len = 0
            cur_start = None

    # Current streak: count backwards from last day (allow today to be 0 if yesterday > 0)
    current_streak = 0
    current_start = None
    current_end = None
    if cells:
        idx = len(cells) - 1
        if cells[idx]["count"] == 0 and cells[idx]["level"] == 0 and idx > 0:
            idx -= 1
        while idx >= 0 and (cells[idx]["count"] > 0 or cells[idx]["level"] > 0):
            current_streak += 1
            if current_end is None:
                current_end = cells[idx]["date"]
            current_start = cells[idx]["date"]
            idx -= 1

    # Group into 7-day weeks
    weeks: list[list[dict[str, Any]]] = []
    for i in range(0, len(cells), 7):
        weeks.append(cells[i : i + 7])

    return {
        "total_contributions": total_contributions,
        "current_streak": current_streak,
        "current_streak_start": current_start,
        "current_streak_end": current_end,
        "longest_streak": longest,
        "longest_streak_start": longest_start,
        "longest_streak_end": longest_end,
        "date_range_start": cells[0]["date"] if cells else None,
        "date_range_end": cells[-1]["date"] if cells else None,
        "weeks": weeks,
    }


async def fetch_and_cache_profile_stats(username: str = "Dharaneesh20") -> dict[str, Any]:
    import asyncio

    username = (username or "Dharaneesh20").strip()
    cache_key = f"profile:{username.lower()}"
    db = get_db()
    cached = await db.github_cache.find_one({"repo": cache_key})
    now = datetime.now(timezone.utc)

    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "dharaneesh20-self-hosting",
    }
    if settings.GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {settings.GITHUB_TOKEN}"

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            user_r, repos_r, prs_r, commits_r, contrib_r = await asyncio.gather(
                client.get(f"https://api.github.com/users/{username}", headers=headers),
                client.get(f"https://api.github.com/users/{username}/repos?per_page=100&type=owner", headers=headers),
                client.get(f"https://api.github.com/search/issues?q=author:{username}+type:pr", headers=headers),
                client.get(f"https://api.github.com/search/commits?q=author:{username}", headers=headers),
                client.get(f"https://github.com/users/{username}/contributions", headers={"User-Agent": "dharaneesh20-self-hosting"}),
            )

        if user_r.status_code in (403, 429):
            raise RuntimeError("GitHub API rate limit exceeded")
        if user_r.status_code >= 400:
            raise RuntimeError(f"GitHub user lookup returned {user_r.status_code}")

        user_data = user_r.json()
        repos_data = repos_r.json() if repos_r.status_code == 200 else []
        total_stars = sum(int(r.get("stargazers_count", 0)) for r in repos_data if isinstance(r, dict))
        prs_count = int((prs_r.json() or {}).get("total_count", 0)) if prs_r.status_code == 200 else 0
        commits_count = int((commits_r.json() or {}).get("total_count", 0)) if commits_r.status_code == 200 else 0

        contrib_data = (
            _parse_contributions_html(contrib_r.text)
            if contrib_r.status_code == 200
            else {
                "total_contributions": 0,
                "current_streak": 0,
                "current_streak_start": None,
                "current_streak_end": None,
                "longest_streak": 0,
                "longest_streak_start": None,
                "longest_streak_end": None,
                "date_range_start": None,
                "date_range_end": None,
                "weeks": [],
            }
        )

        stats = {
            "username": user_data.get("login", username),
            "avatar_url": user_data.get("avatar_url", ""),
            "html_url": user_data.get("html_url", f"https://github.com/{username}"),
            "followers": int(user_data.get("followers", 0)),
            "public_repos": int(user_data.get("public_repos", 0)),
            "total_stars": total_stars,
            "prs": prs_count,
            "commits": commits_count,
            **contrib_data,
            "fetched_at": now.isoformat(),
            "stale": False,
        }

        await db.github_cache.update_one(
            {"repo": cache_key},
            {"$set": {"repo": cache_key, "stats": stats, "fetched_at": now}},
            upsert=True,
        )
        return stats
    except Exception as exc:
        if cached and cached.get("stats"):
            st = dict(cached["stats"])
            st["stale"] = True
            st["error"] = str(exc)
            return st
        return {
            "username": username,
            "html_url": f"https://github.com/{username}",
            "followers": 0,
            "public_repos": 0,
            "total_stars": 0,
            "prs": 0,
            "commits": 0,
            "total_contributions": 0,
            "current_streak": 0,
            "longest_streak": 0,
            "weeks": [],
            "fetched_at": None,
            "stale": False,
            "error": str(exc),
        }


async def get_profile_stats() -> dict[str, Any]:
    db = get_db()
    settings_doc = await db.settings.find_one({"_id": "global"}) or {}
    username = (settings_doc.get("github_username") or "Dharaneesh20").strip()
    cache_key = f"profile:{username.lower()}"
    cached = await db.github_cache.find_one({"repo": cache_key})
    if cached and cached.get("stats"):
        return cached["stats"]
    return await fetch_and_cache_profile_stats(username)


class GitHubProfileSyncManager:
    def __init__(self) -> None:
        self._task = None

    def start(self) -> None:
        import asyncio

        if self._task is None or self._task.done():
            self._task = asyncio.create_task(self._loop())

    async def stop(self) -> None:
        import asyncio
        import contextlib

        if self._task and not self._task.done():
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._task

    async def _loop(self) -> None:
        import asyncio

        # Initial fetch on startup if cache is missing
        try:
            await get_profile_stats()
        except Exception:
            pass

        while True:
            await asyncio.sleep(60)
            try:
                db = get_db()
                doc = await db.settings.find_one({"_id": "global"}) or {}
                if not doc.get("github_sync_enabled", True):
                    continue
                username = (doc.get("github_username") or "Dharaneesh20").strip()
                interval_min = max(5, min(1440, int(doc.get("github_sync_interval_minutes", 60))))
                cache_key = f"profile:{username.lower()}"
                cached = await db.github_cache.find_one({"repo": cache_key})
                now = datetime.now(timezone.utc)
                should_fetch = True
                if cached and cached.get("fetched_at"):
                    fa = cached["fetched_at"]
                    if fa.tzinfo is None:
                        fa = fa.replace(tzinfo=timezone.utc)
                    if now - fa < timedelta(minutes=interval_min):
                        should_fetch = False
                if should_fetch:
                    await fetch_and_cache_profile_stats(username)
            except asyncio.CancelledError:
                raise
            except Exception:
                pass


github_sync_manager = GitHubProfileSyncManager()
