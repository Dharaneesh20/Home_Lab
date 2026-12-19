import { NextResponse } from "next/server";

const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:7000";

export function middleware(request) {
  const { pathname, search } = request.nextUrl;

  // Proxy /p/* and /api/* directly to FastAPI without Next.js trailing-slash 308 redirects
  if (pathname.startsWith("/p/") || pathname === "/p" || pathname.startsWith("/api/")) {
    return NextResponse.rewrite(new URL(`${pathname}${search}`, backendUrl));
  }

  // Never intercept Next.js internals or portal pages
  if (
    pathname === "/" ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/projects/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  ) {
    return NextResponse.next();
  }

  // Fallback for proxied project root-absolute assets/modules (/@react-refresh, /src/main.tsx, /assets/*)
  const referer = request.headers.get("referer") || "";
  const activeCookie = request.cookies.get("active_project")?.value;
  if (referer.includes("/p/") || activeCookie) {
    return NextResponse.rewrite(new URL(`${pathname}${search}`, backendUrl));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!favicon.ico).*)"],
};
