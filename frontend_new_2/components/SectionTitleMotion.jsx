"use client";

import { useEffect, useRef, useState } from "react";
import { Github } from "lucide-react";

export function SectionTitleMotion({
  leading,
  accent,
  variant = "rise", // "rise" | "github" | "split"
}) {
  const hostRef = useRef(null);
  const innerRef = useRef(null);
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const logoRef = useRef(null);

  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setEntered(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setEntered(true);
          obs.disconnect();
        }
      },
      { threshold: 0.18 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    let smoothExit = 0;
    let smoothRot = 0;
    let raf = 0;
    let last = 0;

    const tick = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      const el = hostRef.current;
      const inner = innerRef.current;
      if (el && inner) {
        const rect = el.getBoundingClientRect();
        // Exit starts once the title rises above the top 22% of the viewport
        const exitTrigger = window.innerHeight * 0.22;
        const targetExit =
          rect.top < exitTrigger
            ? Math.min(1, Math.max(0, (exitTrigger - rect.top) / 280))
            : 0;

        const alpha = 1 - Math.exp(-14 * dt);
        smoothExit += (targetExit - smoothExit) * alpha;
        const t = smoothExit;

        if (variant === "split") {
          const op = Math.max(0, 1 - Math.pow(t * 1.15, 1.3));
          const blur = t * 7;
          inner.style.opacity = op.toFixed(3);
          inner.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : "none";
          if (leftRef.current) {
            leftRef.current.style.transform = `translate3d(${(-t * 54).toFixed(1)}px, ${(-t * 28).toFixed(1)}px, 0)`;
          }
          if (rightRef.current) {
            rightRef.current.style.transform = `translate3d(${(t * 54).toFixed(1)}px, ${(-t * 28).toFixed(1)}px, 0)`;
          }
        } else {
          const y = -t * 48;
          const scale = 1 + t * 0.06;
          const op = Math.max(0, 1 - Math.pow(t * 1.15, 1.35));
          const blur = t * 7;
          inner.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
          inner.style.opacity = op.toFixed(3);
          inner.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : "none";
        }

        if (variant === "github" && logoRef.current) {
          const targetRot = window.scrollY * 0.35;
          smoothRot += (targetRot - smoothRot) * (1 - Math.exp(-10 * dt));
          logoRef.current.style.transform = `rotate(${smoothRot.toFixed(1)}deg)`;
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [variant]);

  return (
    <div ref={hostRef} className="stm-host">
      <div
        ref={innerRef}
        className={`stm-inner stm-${variant}${entered ? " is-entered" : ""}`}
      >
        <h2 className="section-title" style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.22em" }}>
          {variant === "github" && (
            <span ref={logoRef} className="stm-github-logo" aria-hidden="true">
              <Github size={48} strokeWidth={2.2} />
            </span>
          )}
          <span ref={leftRef} className="stm-word stm-left">
            {leading}
          </span>
          <em ref={rightRef} className="stm-word stm-right">
            {accent}
          </em>
        </h2>
      </div>
    </div>
  );
}
