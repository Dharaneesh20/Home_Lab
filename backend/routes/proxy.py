import asyncio
import re
from urllib.parse import urlparse

import httpx
import websockets
from fastapi import APIRouter, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import HTMLResponse, Response, StreamingResponse

from backend.db import get_db

router = APIRouter(tags=["proxy"])

HOP_BY_HOP_HEADERS = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
    "host",
    "content-length",
}

OFFLINE_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Project Offline - {project_name}</title>
  <style>
    body {{
      margin: 0;
      background: #1e1e1e;
      color: #cccccc;
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
    }}
    .card {{
      background: #252526;
      border: 1px solid #3c3c3c;
      border-top: 3px solid #007acc;
      padding: 2rem 2.5rem;
      max-width: 500px;
      border-radius: 4px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.4);
    }}
    h1 {{ margin: 0 0 0.75rem 0; font-size: 1.25rem; color: #ffffff; }}
    p {{ margin: 0 0 1.25rem 0; color: #9cdcfe; font-size: 0.9rem; line-height: 1.5; }}
    .meta {{ font-size: 0.8rem; color: #858585; margin-bottom: 1.5rem; }}
    a {{
      display: inline-block;
      background: #007acc;
      color: #ffffff;
      text-decoration: none;
      padding: 0.5rem 1rem;
      border-radius: 2px;
      font-size: 0.85rem;
    }}
    a:hover {{ background: #1f8ad2; }}
  </style>
</head>
<body>
  <div class="card">
    <h1>Project is currently offline</h1>
    <p><strong>{project_name}</strong> is not responding on its local service port right now.</p>
    <div class="meta">Service: {service_name} (127.0.0.1:{port})</div>
    <a href="/">← Back to Portal</a>
  </div>
</body>
</html>
"""

_http_client: httpx.AsyncClient | None = None


def get_proxy_client() -> httpx.AsyncClient:
    global _http_client
    if _http_client is None:
        _http_client = httpx.AsyncClient(follow_redirects=False, timeout=httpx.Timeout(60.0, connect=5.0))
    return _http_client


async def close_proxy_client() -> None:
    global _http_client
    if _http_client is not None:
        await _http_client.aclose()
        _http_client = None


def match_service(services: list[dict], subpath: str) -> tuple[dict | None, str]:
    if not subpath.startswith("/"):
        subpath = "/" + subpath

    # Longest route_prefix first
    sorted_services = sorted(
        services,
        key=lambda s: len(s.get("route_prefix") or "/"),
        reverse=True,
    )
    for svc in sorted_services:
        prefix = svc.get("route_prefix") or "/"
        if not prefix.startswith("/"):
            prefix = "/" + prefix
        if len(prefix) > 1 and prefix.endswith("/"):
            prefix = prefix.rstrip("/")

        if prefix == "/":
            target_path = subpath
            return svc, target_path

        if subpath == prefix or subpath.startswith(prefix + "/"):
            if svc.get("strip_prefix", True):
                stripped = subpath[len(prefix):]
                target_path = stripped if stripped.startswith("/") else "/" + stripped
                if target_path == "":
                    target_path = "/"
            else:
                target_path = subpath
            return svc, target_path

    return None, subpath


def _filter_request_cookies(cookie_header: str) -> str:
    if not cookie_header:
        return ""
    parts = [c.strip() for c in cookie_header.split(";") if c.strip()]
    filtered = [
        p for p in parts
        if not p.startswith("portal_session=") and not p.startswith("active_project=")
    ]
    return "; ".join(filtered)


def _rewrite_location(location: str, slug: str, target_port: int) -> str:
    prefix = f"/p/{slug}"
    if location.startswith("/"):
        if location == prefix or location.startswith(prefix + "/"):
            return location
        return f"{prefix}{location}"

    parsed = urlparse(location)
    if parsed.scheme in ("http", "https") and parsed.hostname in ("127.0.0.1", "localhost"):
        if parsed.port in (None, target_port):
            path = parsed.path or "/"
            if not (path == prefix or path.startswith(prefix + "/")):
                path = f"{prefix}{path}"
            query = f"?{parsed.query}" if parsed.query else ""
            frag = f"#{parsed.fragment}" if parsed.fragment else ""
            return f"{path}{query}{frag}"
    return location


def _rewrite_set_cookie(cookie_val: str, slug: str) -> str:
    prefix = f"/p/{slug}"
    if re.search(r";\s*path=", cookie_val, flags=re.IGNORECASE):
        def _repl(m: re.Match) -> str:
            orig_path = m.group(1).strip()
            if orig_path == prefix or orig_path.startswith(prefix + "/"):
                return f"; Path={orig_path}"
            if not orig_path.startswith("/"):
                orig_path = "/" + orig_path
            return f"; Path={prefix}{orig_path}"

        return re.sub(r";\s*path=([^;]*)", _repl, cookie_val, flags=re.IGNORECASE)
    return f"{cookie_val}; Path={prefix}/"


def _build_isolation_script(slug: str) -> str:
    prefix = f"/p/{slug}"
    return f"""<script>
(function() {{
  var P = {prefix!r};
  function rewriteUrl(u) {{
    if (typeof u !== "string") return u;
    if (u.startsWith(window.location.origin + "/")) {{
      u = u.slice(window.location.origin.length);
    }}
    if (u.startsWith("/") && !u.startsWith("//") && u !== P && !u.startsWith(P + "/") && !u.startsWith("/api/public/") && !u.startsWith("/api/admin/") && u !== "/admin" && !u.startsWith("/admin/")) {{
      return P + u;
    }}
    return u;
  }}
  // Normalize initial /p/<slug>/... path so client-side routers (React Router, Vue Router) match "/" and sub-routes
  if (window.location.pathname === P || window.location.pathname.startsWith(P + "/")) {{
    var stripped = window.location.pathname.slice(P.length) || "/";
    try {{
      history.replaceState(history.state, "", stripped + window.location.search + window.location.hash);
    }} catch (e) {{}}
  }}
  var origFetch = window.fetch;
  if (origFetch) {{
    window.fetch = function(input, init) {{
      if (typeof input === "string") {{
        input = rewriteUrl(input);
      }} else if (input && typeof Request !== "undefined" && input instanceof Request) {{
        try {{
          var u = new URL(input.url);
          if (u.origin === window.location.origin) {{
            var np = rewriteUrl(u.pathname);
            if (np !== u.pathname) {{
              input = new Request(np + u.search + u.hash, input);
            }}
          }}
        }} catch (e) {{}}
      }}
      return origFetch.call(this, input, init);
    }};
  }}
  var origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method, url) {{
    var args = Array.prototype.slice.call(arguments);
    if (typeof url === "string") args[1] = rewriteUrl(url);
    return origOpen.apply(this, args);
  }};
  var OrigWS = window.WebSocket;
  if (OrigWS) {{
    window.WebSocket = function(url, protocols) {{
      if (typeof url === "string") {{
        try {{
          var wu = new URL(url, window.location.href);
          if (wu.host === window.location.host) {{
            wu.pathname = rewriteUrl(wu.pathname);
            url = wu.toString();
          }}
        }} catch (e) {{}}
      }}
      return protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
    }};
    window.WebSocket.prototype = OrigWS.prototype;
  }}
}})();
</script>"""


def _inject_isolation_script(html: str, slug: str) -> str:
    script = _build_isolation_script(slug)
    m = re.search(r"<head[^>]*>", html, flags=re.IGNORECASE)
    if m:
        idx = m.end()
        return html[:idx] + "\n" + script + "\n" + html[idx:]
    return script + "\n" + html


def _extract_slug_from_referer(referer: str) -> str | None:
    if not referer:
        return None
    parsed = urlparse(referer)
    m = re.match(r"^/p/([a-z0-9_-]+)(?:/|$)", parsed.path)
    return m.group(1) if m else None


async def proxy_http_request(request: Request, slug: str, subpath: str) -> Response:
    db = get_db()
    project = await db.projects.find_one({"slug": slug})
    if not project:
        return HTMLResponse(
            OFFLINE_HTML.format(
                project_name=slug,
                service_name="unknown",
                port="N/A",
            ),
            status_code=404,
        )

    services = project.get("services", [])
    svc, target_path = match_service(services, subpath)
    if not svc or not isinstance(svc.get("port"), int):
        return HTMLResponse(
            OFFLINE_HTML.format(
                project_name=project.get("name", slug),
                service_name="unconfigured",
                port="N/A",
            ),
            status_code=503,
        )

    port = int(svc["port"])
    query = request.url.query
    target_url = f"http://127.0.0.1:{port}{target_path}"
    if query:
        target_url = f"{target_url}?{query}"

    headers = {}
    for k, v in request.headers.items():
        kl = k.lower()
        if kl in HOP_BY_HOP_HEADERS:
            continue
        if kl == "accept-encoding":
            # Keep HTML uncompressed so we can inject the path-isolation script cleanly
            continue
        if kl == "cookie":
            cleaned = _filter_request_cookies(v)
            if cleaned:
                headers["cookie"] = cleaned
            continue
        headers[k] = v

    headers["X-Forwarded-Prefix"] = f"/p/{slug}"
    headers["X-Forwarded-Proto"] = request.headers.get("x-forwarded-proto", request.url.scheme)
    headers["X-Forwarded-Host"] = request.headers.get("host", request.url.netloc)

    client = get_proxy_client()

    async def body_stream():
        async for chunk in request.stream():
            yield chunk

    try:
        req = client.build_request(
            method=request.method,
            url=target_url,
            headers=headers,
            content=body_stream(),
        )
        upstream_resp = await client.send(req, stream=True)
    except (httpx.ConnectError, httpx.ConnectTimeout, OSError):
        return HTMLResponse(
            OFFLINE_HTML.format(
                project_name=project.get("name", slug),
                service_name=svc.get("name", "service"),
                port=port,
            ),
            status_code=503,
        )
    except httpx.HTTPError:
        return HTMLResponse(
            OFFLINE_HTML.format(
                project_name=project.get("name", slug),
                service_name=svc.get("name", "service"),
                port=port,
            ),
            status_code=503,
        )

    resp_headers = []
    for k, v in upstream_resp.headers.multi_items():
        kl = k.lower()
        if kl in HOP_BY_HOP_HEADERS:
            continue
        if kl == "location":
            v = _rewrite_location(v, slug, port)
        elif kl == "set-cookie":
            v = _rewrite_set_cookie(v, slug)
        resp_headers.append((k, v))

    content_type = upstream_resp.headers.get("content-type", "")
    is_html = "text/html" in content_type.lower() and request.method.upper() == "GET"

    if is_html:
        raw_bytes = await upstream_resp.aread()
        await upstream_resp.aclose()
        html_text = raw_bytes.decode("utf-8", errors="replace")
        injected = _inject_isolation_script(html_text, slug)
        resp = Response(
            content=injected.encode("utf-8"),
            status_code=upstream_resp.status_code,
            media_type="text/html; charset=utf-8",
        )
        for k, v in resp_headers:
            if k.lower() in ("content-type", "content-encoding"):
                continue
            resp.headers.append(k, v)
        resp.set_cookie("active_project", slug, path="/", samesite="lax")
        return resp

    async def iter_response():
        try:
            async for chunk in upstream_resp.aiter_raw():
                yield chunk
        finally:
            await upstream_resp.aclose()

    resp = StreamingResponse(
        iter_response(),
        status_code=upstream_resp.status_code,
        media_type=content_type or None,
    )
    for k, v in resp_headers:
        resp.headers.append(k, v)
    resp.set_cookie("active_project", slug, path="/", samesite="lax")
    return resp


@router.api_route(
    "/p/{slug}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
)
async def proxy_root_no_slash(request: Request, slug: str):
    return await proxy_http_request(request, slug, "/")


@router.api_route(
    "/p/{slug}/{subpath:path}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
)
async def proxy_subpath(request: Request, slug: str, subpath: str):
    return await proxy_http_request(request, slug, "/" + subpath)


async def _proxy_websocket(websocket: WebSocket, slug: str, subpath: str):
    db = get_db()
    project = await db.projects.find_one({"slug": slug})
    if not project:
        await websocket.close(code=1008)
        return

    svc, target_path = match_service(project.get("services", []), subpath)
    if not svc or not isinstance(svc.get("port"), int):
        await websocket.close(code=1008)
        return

    port = int(svc["port"])
    query = websocket.url.query
    ws_url = f"ws://127.0.0.1:{port}{target_path}"
    if query:
        ws_url = f"{ws_url}?{query}"

    subprotocols = websocket.headers.get("sec-websocket-protocol")
    proto_list = [p.strip() for p in subprotocols.split(",")] if subprotocols else None

    extra_headers = {
        "X-Forwarded-Prefix": f"/p/{slug}",
        "X-Forwarded-Proto": websocket.headers.get("x-forwarded-proto", "http"),
        "X-Forwarded-Host": websocket.headers.get("host", ""),
    }
    raw_cookie = websocket.headers.get("cookie", "")
    cleaned_cookie = _filter_request_cookies(raw_cookie)
    if cleaned_cookie:
        extra_headers["Cookie"] = cleaned_cookie

    try:
        async with websockets.connect(
            ws_url,
            additional_headers=extra_headers,
            subprotocols=proto_list,
        ) as upstream_ws:
            accepted_subproto = upstream_ws.subprotocol
            await websocket.accept(subprotocol=accepted_subproto)

            async def client_to_upstream():
                try:
                    while True:
                        msg = await websocket.receive()
                        if msg["type"] == "websocket.disconnect":
                            break
                        if "text" in msg and msg["text"] is not None:
                            await upstream_ws.send(msg["text"])
                        elif "bytes" in msg and msg["bytes"] is not None:
                            await upstream_ws.send(msg["bytes"])
                except WebSocketDisconnect:
                    pass
                finally:
                    await upstream_ws.close()

            async def upstream_to_client():
                try:
                    async for data in upstream_ws:
                        if isinstance(data, bytes):
                            await websocket.send_bytes(data)
                        else:
                            await websocket.send_text(data)
                except Exception:
                    pass

            await asyncio.gather(client_to_upstream(), upstream_to_client(), return_exceptions=True)
    except Exception:
        try:
            await websocket.close(code=1011)
        except Exception:
            pass


@router.websocket("/p/{slug}")
async def proxy_ws_root(websocket: WebSocket, slug: str):
    await _proxy_websocket(websocket, slug, "/")


@router.websocket("/p/{slug}/{subpath:path}")
async def proxy_ws_subpath(websocket: WebSocket, slug: str, subpath: str):
    await _proxy_websocket(websocket, slug, "/" + subpath)
