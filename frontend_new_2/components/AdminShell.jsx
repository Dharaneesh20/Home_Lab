"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { adminApi } from "../lib/adminApi";

export function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();

  const logout = async () => {
    await adminApi("/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/admin/login");
  };

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/admin" className="brand">
            dharaneesh20<span>.</span>{" "}
            <span
              style={{
                fontFamily: "var(--mono)",
                fontSize: "11px",
                color: "#aaa59d",
                marginLeft: "6px",
              }}
            >
              ADMIN
            </span>
          </Link>

          <nav className="header-nav-links" aria-label="Admin Navigation">
            <Link
              href="/admin"
              style={pathname === "/admin" ? { color: "var(--orange)" } : undefined}
            >
              Overview
            </Link>
            <Link
              href="/admin/projects/new"
              style={
                pathname === "/admin/projects/new"
                  ? { color: "var(--orange)" }
                  : undefined
              }
            >
              New Project
            </Link>
            <Link
              href="/admin/telegram"
              style={
                pathname === "/admin/telegram"
                  ? { color: "var(--orange)" }
                  : undefined
              }
            >
              Telegram &amp; ASCII
            </Link>
            <Link
              href="/admin/logs"
              style={
                pathname === "/admin/logs"
                  ? { color: "var(--orange)" }
                  : undefined
              }
            >
              Logs
            </Link>
            <Link href="/">Public Site ↗</Link>
          </nav>

          <div className="header-actions">
            <button type="button" className="header-cta" onClick={logout}>
              Sign out <span>→</span>
            </button>
          </div>
        </div>
      </header>

      <main style={{ paddingTop: "66px", paddingBottom: "84px", minHeight: "100dvh" }}>
        {children}
      </main>

      <nav className="mobile-dock" aria-label="Admin mobile navigation">
        <Link href="/admin" className={pathname === "/admin" ? "is-active" : ""}>
          Overview
        </Link>
        <Link
          href="/admin/projects/new"
          className={pathname === "/admin/projects/new" ? "is-active" : ""}
        >
          + Project
        </Link>
        <Link
          href="/admin/telegram"
          className={pathname === "/admin/telegram" ? "is-active" : ""}
        >
          Config
        </Link>
        <Link
          href="/admin/logs"
          className={pathname === "/admin/logs" ? "is-active" : ""}
        >
          Logs
        </Link>
        <Link href="/">Site</Link>
      </nav>
    </>
  );
}
