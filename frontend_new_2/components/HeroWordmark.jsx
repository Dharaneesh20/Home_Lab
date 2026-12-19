"use client";

import { useEffect, useRef } from "react";

const LETTERS = ["H", "O", "M", "E", "L", "A", "B", "."];

export function HeroWordmark({ ready = true }) {
  const wrapRef = useRef(null);
  const letterRefs = useRef([]);
  const targetRef = useRef(0);
  const smoothRef = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const range = Math.max(360, window.innerHeight * 0.65);
      targetRef.current = Math.min(1, Math.max(0, window.scrollY / range));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    let raf = 0;
    let last = 0;

    const frame = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      const alpha = 1 - Math.exp(-14 * dt);
      smoothRef.current += (targetRef.current - smoothRef.current) * alpha;
      const t = smoothRef.current;

      const wrap = wrapRef.current;
      if (wrap) {
        const y = -t * 110;
        const scale = 1 + t * 0.14;
        const opacity = Math.max(0, 1 - Math.pow(t * 1.15, 1.35));
        const blur = t * 9;
        wrap.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        wrap.style.opacity = opacity.toFixed(3);
        wrap.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : "none";
      }

      // Per-letter kinetic dispersion on scroll exit
      const mid = (LETTERS.length - 1) / 2;
      for (let i = 0; i < LETTERS.length; i++) {
        const el = letterRefs.current[i];
        if (!el) continue;
        const dir = i - mid;
        const spreadX = dir * t * 18;
        const liftY = -Math.abs(dir) * t * 8;
        const rot = dir * t * 2.2;
        el.style.transform = `translate3d(${spreadX.toFixed(1)}px, ${liftY.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={wrapRef} className="hero-wordmark-wrap">
      <h1 className={`hero-wordmark${ready ? " is-entered" : ""}`}>
        {LETTERS.map((ch, i) => {
          const isDot = ch === ".";
          return (
            <span
              key={i}
              className="hw-mask"
              style={{ "--i": i }}
            >
              <span
                ref={(el) => {
                  letterRefs.current[i] = el;
                }}
                className={`hw-char${isDot ? " hw-dot" : ""}`}
              >
                {isDot ? <span className="hw-dot-inner">.</span> : ch}
              </span>
            </span>
          );
        })}
      </h1>
    </div>
  );
}
