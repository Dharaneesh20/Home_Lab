"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

function ProjectCard({ p, idx }) {
  return (
    <article className="showcase-card" style={{ height: "100%" }}>
      <Link href={`/projects/${p.slug}`} className="showcase-frame">
        <div className="showcase-bar">
          <span>
            {String(idx + 1).padStart(2, "0")} // /p/{p.slug}/
          </span>
          <span
            className={`status-badge ${p.is_live ? "online" : "offline"}`}
            style={{
              color: p.is_live ? "#4ade80" : "#f87171",
              padding: "2px 8px",
              fontSize: "9px",
            }}
          >
            {p.is_live ? "Live" : "Offline"}
          </span>
        </div>

        <div className="showcase-viewport">
          {p.is_live ? (
            <iframe
              src={`/p/${p.slug}/`}
              title={`${p.name} preview`}
              loading="lazy"
              tabIndex={-1}
              sandbox="allow-scripts allow-same-origin"
              style={{
                width: "250%",
                height: "250%",
                transform: "scale(0.4)",
                transformOrigin: "top left",
                border: 0,
                pointerEvents: "none",
                background: "#fff",
              }}
            />
          ) : (
            <div
              style={{
                height: "100%",
                display: "grid",
                placeItems: "center",
                padding: "24px",
                textAlign: "center",
                color: "var(--paper)",
                fontFamily: "var(--mono)",
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: "var(--display)",
                    fontSize: "24px",
                    fontWeight: 700,
                    color: "var(--orange)",
                    marginBottom: "8px",
                  }}
                >
                  {p.name.toUpperCase()}
                </div>
                <div style={{ fontSize: "11px", opacity: 0.7 }}>
                  /p/{p.slug}/ · SERVICE OFFLINE
                </div>
              </div>
            </div>
          )}
        </div>
      </Link>

      <div className="showcase-body">
        <div>
          <Link href={`/projects/${p.slug}`}>
            <h3 className="showcase-title">{p.name}</h3>
          </Link>
          <p
            style={{
              margin: "10px 0 0",
              color: "var(--muted)",
              fontSize: "15px",
              lineHeight: 1.55,
            }}
          >
            {p.short_description || "Self-hosted application ready for inspection."}
          </p>
        </div>

        <div>
          {(p.tech_stack || []).length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "6px",
                marginBottom: "18px",
              }}
            >
              {p.tech_stack.map((tech) => (
                <span key={tech} className="project-kind">
                  {tech}
                </span>
              ))}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              paddingTop: "14px",
              borderTop: "1px solid var(--line)",
              flexWrap: "wrap",
            }}
          >
            <Link
              href={`/projects/${p.slug}`}
              className="text-link"
              style={{ color: "var(--ink)", fontWeight: 700 }}
            >
              Inspect Architecture <span>→</span>
            </Link>
            <a
              href={`/p/${p.slug}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-orange"
              style={{ minHeight: "40px", padding: "0 16px" }}
            >
              <span>Test Live</span>
              <span>↗</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProjectCarousel({ projects }) {
  const trackRef = useRef(null);
  const offsetRef = useRef(0);
  const scrollBoostRef = useRef(0);
  const mouseSpeedRef = useRef(1);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    let lastScrollY = window.scrollY;
    const onScroll = () => {
      const dy = Math.abs(window.scrollY - lastScrollY);
      lastScrollY = window.scrollY;
      // Boost carousel speed proportionally to page scroll velocity
      scrollBoostRef.current = Math.min(18, scrollBoostRef.current + dy * 0.14);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = 0;

    const tick = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      const track = trackRef.current;
      if (track) {
        const halfWidth = track.scrollWidth / 2;
        // Decay scroll velocity boost smoothly back to 0
        scrollBoostRef.current *= Math.pow(0.08, dt);

        const baseSpeed = 48; // px/sec at rest
        const mult = hovered ? mouseSpeedRef.current : 1;
        const speed = baseSpeed * mult + scrollBoostRef.current * 42;

        offsetRef.current += speed * dt;
        if (halfWidth > 0 && offsetRef.current >= halfWidth) {
          offsetRef.current -= halfWidth;
        } else if (halfWidth > 0 && offsetRef.current < 0) {
          offsetRef.current += halfWidth;
        }
        track.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [hovered]);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const norm = (e.clientX - rect.left) / Math.max(1, rect.width); // 0..1
    // Center = pause (0), left = reverse (-1.6), right = forward (+1.6)
    const centered = (norm - 0.5) * 2;
    mouseSpeedRef.current = Math.abs(centered) < 0.2 ? 0 : centered * 1.8;
  };

  const doubled = [...projects, ...projects];

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "10px",
          fontFamily: "var(--mono)",
          fontSize: "11px",
          color: "var(--muted)",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        <span>AUTO-CAROUSEL // SCROLL PAGE TO ACCELERATE · MOVE MOUSE L/R TO STEER</span>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            className="chip-btn"
            onClick={() => {
              offsetRef.current = Math.max(0, offsetRef.current - 380);
            }}
          >
            ← Prev
          </button>
          <button
            type="button"
            className="chip-btn"
            onClick={() => {
              offsetRef.current += 380;
            }}
          >
            Next →
          </button>
        </div>
      </div>

      <div
        className="carousel-shell"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false);
          mouseSpeedRef.current = 1;
        }}
        onMouseMove={handleMouseMove}
      >
        <div ref={trackRef} className="carousel-track">
          {doubled.map((p, i) => (
            <div key={`${p.slug}-${i}`} className="carousel-item">
              <ProjectCard p={p} idx={i % projects.length} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export { ProjectCard };
