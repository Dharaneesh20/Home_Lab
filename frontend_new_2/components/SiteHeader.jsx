"use client";

import { useState } from "react";
import Link from "next/link";

export function SiteHeader({ onOpenTerminal }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand">
            dharaneesh20<span>.</span>
          </Link>

          <nav className="header-nav-links" aria-label="Primary">
            <Link href="/#projects">Projects</Link>
            <Link href="/#architecture">Architecture</Link>
            <Link href="/#activity">GitHub</Link>
            <Link href="/#readme">README</Link>
            {onOpenTerminal && (
              <button type="button" onClick={onOpenTerminal}>Terminal</button>
            )}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className={`menu-toggle${open ? " is-open" : ""}`}
              aria-label="Toggle menu"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div className={`menu-panel${open ? " is-open" : ""}`} aria-hidden={!open}>
        <div className="menu-topline">
          <span>DHARANEESH20 // HOME LAB WORKSTATION</span>
          <span>SELF-HOSTED PORTFOLIO</span>
        </div>
        <div className="menu-links">
          <Link href="/#projects" onClick={() => setOpen(false)}>
            <span className="menu-number">01</span>
            <span>Projects</span>
            <span className="menu-arrow">→</span>
          </Link>
          <Link href="/#architecture" onClick={() => setOpen(false)}>
            <span className="menu-number">02</span>
            <span>Architecture &amp; Telemetry</span>
            <span className="menu-arrow">→</span>
          </Link>
          <Link href="/#activity" onClick={() => setOpen(false)}>
            <span className="menu-number">03</span>
            <span>GitHub Activity</span>
            <span className="menu-arrow">→</span>
          </Link>
          <Link href="/#readme" onClick={() => setOpen(false)}>
            <span className="menu-number">04</span>
            <span>Home Lab README</span>
            <span className="menu-arrow">→</span>
          </Link>
          {onOpenTerminal && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenTerminal();
              }}
            >
              <span className="menu-number">05</span>
              <span>Workstation Terminal</span>
              <span className="menu-arrow">→</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
