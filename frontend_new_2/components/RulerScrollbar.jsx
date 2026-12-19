"use client";

import { useEffect, useRef, useState } from "react";

const TOTAL_TICKS = 40;

export function RulerScrollbar() {
  const trackRef = useRef(null);
  const needleRef = useRef(null);
  const badgeRef = useRef(null);
  const lineRefs = useRef([]);
  const numRefs = useRef([]);

  const targetRef = useRef(0);
  const smoothRef = useRef(0);
  const draggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const updateTarget = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      targetRef.current = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };
    updateTarget();
    window.addEventListener("scroll", updateTarget, { passive: true });
    window.addEventListener("resize", updateTarget, { passive: true });

    let raf = 0;
    let last = 0;

    const frame = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      // Fluid exponential damping
      const alpha = 1 - Math.exp(-16 * dt);
      smoothRef.current += (targetRef.current - smoothRef.current) * alpha;
      const p = smoothRef.current;

      const track = trackRef.current;
      const needle = needleRef.current;
      if (track && needle) {
        const h = track.clientHeight;
        needle.style.transform = `translate3d(0, ${p * h}px, 0)`;
      }

      const exactTick = p * TOTAL_TICKS;
      if (badgeRef.current) {
        badgeRef.current.textContent = String(Math.round(exactTick));
      }

      // Gaussian wave falloff across all ticks
      for (let i = 0; i <= TOTAL_TICKS; i++) {
        const line = lineRefs.current[i];
        if (!line) continue;
        const isMajor = i % 5 === 0;
        const dist = Math.abs(i - exactTick);
        const wave = Math.exp(-(dist * dist) * 0.38);
        const baseW = isMajor ? 14 : 7;
        const width = baseW + wave * 14;
        line.style.width = `${width.toFixed(1)}px`;
        line.style.opacity = `${(isMajor ? 0.55 : 0.3) + wave * 0.65}`;

        const num = numRefs.current[i];
        if (num) {
          num.style.opacity = `${0.45 + wave * 0.55}`;
          num.style.transform = `translate3d(${(-wave * 4).toFixed(1)}px, 0, 0)`;
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", updateTarget);
      window.removeEventListener("resize", updateTarget);
    };
  }, []);

  const scrollToClientY = (clientY, instant = false) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / Math.max(1, rect.height)));
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: ratio * maxScroll, behavior: instant ? "auto" : "smooth" });
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e) => scrollToClientY(e.clientY, true);
    const onUp = () => {
      draggingRef.current = false;
      setDragging(false);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragging]);

  return (
    <aside
      ref={trackRef}
      aria-label="Page ruler scrollbar"
      className="ruler-scrollbar"
      onPointerDown={(e) => {
        draggingRef.current = true;
        setDragging(true);
        scrollToClientY(e.clientY, true);
      }}
    >
      <div className="ruler-ticks">
        {Array.from({ length: TOTAL_TICKS + 1 }).map((_, i) => {
          const isMajor = i % 5 === 0;
          return (
            <div key={i} className="ruler-tick-row">
              {isMajor && (
                <span
                  ref={(el) => {
                    numRefs.current[i] = el;
                  }}
                  className="ruler-num"
                >
                  {i}
                </span>
              )}
              <span
                ref={(el) => {
                  lineRefs.current[i] = el;
                }}
                className={`ruler-line${isMajor ? " is-major" : ""}`}
              />
            </div>
          );
        })}
      </div>

      <div ref={needleRef} className="ruler-needle" style={{ top: "-1px" }}>
        <span ref={badgeRef} className="ruler-needle-badge">
          0
        </span>
        <span className="ruler-needle-bar" />
      </div>
    </aside>
  );
}
