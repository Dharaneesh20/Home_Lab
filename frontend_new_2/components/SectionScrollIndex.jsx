"use client";

import { useEffect, useState } from "react";

const SECTIONS = [
  { id: "top", label: "HOMELAB", num: "00" },
  { id: "projects", label: "LIVE PROJECTS", num: "01" },
  { id: "activity", label: "GITHUB ACTIVITY", num: "02" },
  { id: "architecture", label: "ARCHITECTURE", num: "03" },
];

const ROW_HEIGHT = 24;

export function SectionScrollIndex({ onOpenTerminal }) {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const triggerY = window.innerHeight * 0.42;
      let current = 0;
      for (let i = 1; i < SECTIONS.length; i++) {
        const el = document.getElementById(SECTIONS[i].id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= triggerY) {
            current = i;
          }
        }
      }
      setActiveIdx(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const jumpTo = (id) => {
    if (id === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const totalCount = SECTIONS.length;

  return (
    <nav
      className="section-scroll-index"
      aria-label="Section progress index"
      style={{
        height: `${(totalCount + (onOpenTerminal ? 1 : 0)) * ROW_HEIGHT + 6}px`,
      }}
    >
      {SECTIONS.map((sec, realIdx) => {
        // Compute fluid visual slot so active section glides to top (slot 0)
        const visualSlot = (realIdx - activeIdx + totalCount) % totalCount;
        const isActive = realIdx === activeIdx;
        const isPassed = realIdx < activeIdx;

        return (
          <button
            key={sec.id}
            type="button"
            onClick={() => jumpTo(sec.id)}
            className={`ssi-item${isActive ? " is-active" : ""}${
              isPassed ? " is-passed" : ""
            }`}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              height: `${ROW_HEIGHT}px`,
              transform: `translate3d(${isActive ? 6 : 0}px, ${visualSlot * ROW_HEIGHT}px, 0)`,
            }}
          >
            <span className="ssi-dot" />
            <span className="ssi-num">{sec.num}</span>
            <span className="ssi-label">{sec.label}</span>
          </button>
        );
      })}

      {onOpenTerminal && (
        <button
          type="button"
          onClick={onOpenTerminal}
          className="ssi-item"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            height: `${ROW_HEIGHT}px`,
            transform: `translate3d(0, ${totalCount * ROW_HEIGHT + 4}px, 0)`,
          }}
        >
          <span className="ssi-dot" />
          <span className="ssi-num">04</span>
          <span className="ssi-label">TERMINAL ↗</span>
        </button>
      )}
    </nav>
  );
}
