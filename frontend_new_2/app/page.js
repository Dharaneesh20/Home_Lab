"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArchitectureFlowchart } from "../components/ArchitectureFlowchart";
import { BootScreen } from "../components/BootScreen";
import { GitHubStatsBento } from "../components/GitHubStatsBento";
import { HeroWordmark } from "../components/HeroWordmark";
import { ProjectCard, ProjectCarousel } from "../components/ProjectCarousel";
import { RulerScrollbar } from "../components/RulerScrollbar";
import { SectionScrollIndex } from "../components/SectionScrollIndex";
import { SectionTitleMotion } from "../components/SectionTitleMotion";
import { SiteHeader } from "../components/SiteHeader";
import { TerminalModal } from "../components/TerminalModal";
import { publicApi } from "../lib/api";

const TOPOLOGY = [
  {
    title: "Internet",
    text: "Recruiters and visitors connect over HTTPS to one public tunnel URL.",
  },
  {
    title: "Cloudflare",
    text: "Cloudflare Quick Tunnel terminates TLS and forwards traffic over HTTP/2.",
  },
  {
    title: "Single Tunnel",
    text: "Managed by FastAPI with health checks, auto-restart, and Telegram alerts.",
  },
  {
    title: "Path Proxy",
    text: "Routes /p/<slug>/ longest-prefix-first to each local service port.",
  },
  {
    title: "Host Machine",
    text: "Runs FastAPI, MongoDB, and your local project servers with zero cloud cost.",
  },
  {
    title: "Live Apps",
    text: "Full HTTP, streaming, file uploads, and WebSockets proxied to local apps.",
  },
];

export default function HomePage() {
  const [home, setHome] = useState(null);
  const [githubProfile, setGithubProfile] = useState(null);
  const [bootVisible, setBootVisible] = useState(true);
  const [bootFading, setBootFading] = useState(false);

  const [search, setSearch] = useState("");
  const [techFilter, setTechFilter] = useState("");
  const [sort, setSort] = useState("live");
  const [termOpen, setTermOpen] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [hRes, gRes] = await Promise.allSettled([
        publicApi("/home"),
        publicApi("/github-profile"),
      ]);
      if (hRes.status === "fulfilled") setHome(hRes.value);
      if (gRes.status === "fulfilled") setGithubProfile(gRes.value);
    } catch {
      // keep previous state on transient error
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadAll().finally(() => {
      if (!active) return;
      setTimeout(() => {
        if (!active) return;
        setBootFading(true);
        setTimeout(() => {
          if (active) setBootVisible(false);
        }, 450);
      }, 300);
    });
    return () => {
      active = false;
    };
  }, [loadAll]);

  // Scroll-reveal observer for sections
  useEffect(() => {
    const els = Array.from(document.querySelectorAll(".reveal-section"));
    if (!els.length) return;
    if (typeof IntersectionObserver === "undefined") {
      els.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [home]);

  const projects = home?.projects || [];
  const techOptions = useMemo(() => {
    const set = new Set();
    projects.forEach((p) => (p.tech_stack || []).forEach((t) => set.add(t)));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (techFilter && !(p.tech_stack || []).includes(techFilter)) return false;
      if (!q) return true;
      const hay = [
        p.name,
        p.slug,
        p.short_description,
        ...(p.tech_stack || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
    return [...list].sort((a, b) => {
      if (sort === "live") {
        const diff = Number(Boolean(b.is_live)) - Number(Boolean(a.is_live));
        if (diff !== 0) return diff;
      }
      return a.name.localeCompare(b.name);
    });
  }, [projects, search, techFilter, sort]);

  const liveCount = home?.live_count ?? 0;
  const totalCount = home?.total_count ?? projects.length;
  const tunnelStatus = home?.tunnel_status || "stopped";

  const tickerText = projects.length
    ? projects
        .map(
          (p) =>
            `${p.name} · ${(p.tech_stack || []).slice(0, 2).join("/") || "APP"} · ${
              p.is_live ? "LIVE" : "OFFLINE"
            }`
        )
        .join("  ◆  ")
    : "DHARANEESH20 HOME LAB  ◆  SELF-HOSTED WORKSTATION  ◆  CLOUDFLARE QUICK TUNNEL  ◆  REVERSE PROXY";

  return (
    <>
      <BootScreen
        asciiArt={home?.ascii_loading || ""}
        fadingOut={bootFading}
        visible={bootVisible}
      />

      <SiteHeader onOpenTerminal={() => setTermOpen(true)} />
      <RulerScrollbar />
      <SectionScrollIndex onOpenTerminal={() => setTermOpen(true)} />

      <main>
        {/* Dark Editorial Hero */}
        <section className="hero-section">
          <div className="hero-topline">
            <span className="availability">
              <i aria-hidden="true" />
              {home
                ? `${liveCount} OF ${totalCount} SERVICES LIVE`
                : "CONNECTING TO WORKSTATION"}
            </span>
            <span className="hero-caption">
              TUNNEL: {String(tunnelStatus).toUpperCase()}
            </span>
          </div>

          <div className="hero-art">
            <HeroWordmark ready={!bootVisible || bootFading} />
          </div>

          <div className="hero-copy">
            <p>
              <strong>Dharaneesh20&apos;s Self-Hosted Workstation.</strong>{" "}
              Explore locally running full-stack projects, inspect real GitHub
              commit trees, and test every deployed service live over a single
              Cloudflare Quick Tunnel.
            </p>
            <div className="hero-actions">
              <a href="#projects" className="button button-orange">
                <span>Scroll to live projects</span>
                <span>↓</span>
              </a>
              <button
                type="button"
                className="text-link"
                onClick={() => setTermOpen(true)}
              >
                Open Workstation CLI <span>↗</span>
              </button>
            </div>
          </div>

          <div className="hero-meta">
            <span>PORTAL :7000</span>
            <span>PATH ROUTING /P/&lt;SLUG&gt;/</span>
            <span>MONGODB + FASTAPI + CLOUDFLARED</span>
          </div>
        </section>

        {/* Orange Marquee Ticker */}
        <div className="ticker" aria-hidden="true">
          <div className="ticker-track">
            <span>{tickerText} &nbsp;◆&nbsp; </span>
            <span>{tickerText} &nbsp;◆&nbsp; </span>
          </div>
        </div>

        {/* Metrics + Project Catalog */}
        <section id="projects" className="section section-paper reveal-section">
          <div className="content-wrap">
            <div className="section-heading-row">
              <div>
                <p className="section-label">01 // SELF-HOSTED CATALOG</p>
                <SectionTitleMotion leading="LIVE" accent="PROJECTS." variant="rise" />
              </div>
              <p className="section-intro">
                Click any project row to inspect its architecture, Markdown
                docs, commit graph, and contributors — or launch it live.
              </p>
            </div>

            <div className="metrics-grid">
              <div className="metric">
                <strong>{String(totalCount).padStart(2, "0")}</strong>
                <p>Registered self-hosted projects in the catalog.</p>
              </div>
              <div className="metric">
                <strong>{String(liveCount).padStart(2, "0")}</strong>
                <p>Services currently listening and ready to test live.</p>
              </div>
              <div className="metric">
                <strong>{String(Math.max(0, totalCount - liveCount)).padStart(2, "0")}</strong>
                <p>Offline services (cleanly handled by the proxy).</p>
              </div>
              <div className="metric">
                <strong
                  className={tunnelStatus !== "running" ? "kpi-blink" : undefined}
                  style={{ textTransform: "uppercase", fontSize: "clamp(28px, 3.6vw, 52px)" }}
                >
                  {tunnelStatus !== "running" && <span className="kpi-blink-dot" aria-hidden="true" />}
                  {tunnelStatus}
                </strong>
                <p>Cloudflare Quick Tunnel state.</p>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="filter-row" style={{ marginTop: "48px" }}>
              <input
                type="text"
                className="filter-input"
                placeholder="Filter by name, slug, or stack..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Filter projects"
              />
              <select
                className="filter-select"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort projects"
              >
                <option value="live">Sort: Live first</option>
                <option value="name">Sort: Name (A–Z)</option>
              </select>
              <button
                type="button"
                className="chip-btn"
                aria-pressed={techFilter === ""}
                onClick={() => setTechFilter("")}
              >
                All
              </button>
              {techOptions.slice(0, 8).map((tech) => (
                <button
                  key={tech}
                  type="button"
                  className="chip-btn"
                  aria-pressed={techFilter === tech}
                  onClick={() =>
                    setTechFilter((prev) => (prev === tech ? "" : tech))
                  }
                >
                  {tech}
                </button>
              ))}
            </div>

            {/* Editorial Showcase Grid (<=2 projects) or Auto-Carousel (>2 projects) */}
            {filtered.length === 0 ? (
              <div
                style={{
                  padding: "40px 0",
                  borderTop: "1px solid var(--line)",
                  borderBottom: "1px solid var(--line)",
                  fontFamily: "var(--mono)",
                  fontSize: "13px",
                  color: "var(--muted)",
                }}
              >
                {search || techFilter
                  ? "No projects match your current filter."
                  : "No projects published yet."}
              </div>
            ) : filtered.length > 2 ? (
              <ProjectCarousel projects={filtered} />
            ) : (
              <div className="showcase-grid">
                {filtered.map((p, idx) => (
                  <ProjectCard key={p.slug} p={p} idx={idx} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* GitHub Telemetry Bento */}
        <section id="activity" className="section section-dark reveal-section" style={{ borderBottom: "1px solid var(--line-dark)" }}>
          <div className="content-wrap">
            <div className="section-heading-row">
              <div>
                <p className="section-label">02 // GITHUB TELEMETRY</p>
                <SectionTitleMotion leading="OPEN" accent="ACTIVITY." variant="github" />
              </div>
              <p className="section-intro">
                Live GitHub stars, commits, streaks, and 12-month contribution heatmap synced automatically from the workstation.
              </p>
            </div>
            {githubProfile ? (
              <GitHubStatsBento stats={githubProfile} />
            ) : (
              <p style={{ fontFamily: "var(--mono)", fontSize: "13px", color: "#8c8780" }}>
                Loading GitHub telemetry from workstation... (ensure backend on :7000 is restarted)
              </p>
            )}
          </div>
        </section>

        {/* Sticky Flowchart Scrollytelling */}
        <ArchitectureFlowchart steps={TOPOLOGY} />
      </main>

      <footer className="site-footer" style={{ paddingBottom: "88px" }}>
        <div className="content-wrap footer-row">
          <div>
            <span className="brand">
              dharaneesh20<span>.</span>
            </span>
            <p
              style={{
                margin: "8px 0 0",
                fontFamily: "var(--mono)",
                fontSize: "11px",
                color: "#8c8780",
              }}
            >
              SELF-HOSTED WORKSTATION // PORTAL :7000
            </p>
          </div>
          <div style={{ display: "flex", gap: "18px", fontFamily: "var(--mono)", fontSize: "11px" }}>
            <a href="#projects">Projects</a>
            <a href="#architecture">Architecture</a>
          </div>
        </div>
      </footer>

      <nav className="mobile-dock" aria-label="Mobile navigation">
        <a href="#projects">Projects</a>
        <a href="#architecture">Arch</a>
        <button type="button" onClick={() => setTermOpen(true)}>
          CLI
        </button>
      </nav>

      <TerminalModal
        open={termOpen}
        projects={projects}
        home={home}
        githubProfile={githubProfile}
        onClose={() => setTermOpen(false)}
        onRefresh={loadAll}
      />
    </>
  );
}
