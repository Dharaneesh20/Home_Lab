"use client";

import { useEffect, useRef, useState } from "react";
import { SectionTitleMotion } from "./SectionTitleMotion";

export function ArchitectureFlowchart({ steps }) {
  const sectionRef = useRef(null);
  const [progress, setProgress] = useState(0); // 0..1 across sticky scroll
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    let smooth = 0;
    let raf = 0;
    let last = 0;

    const tick = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;

      const sec = sectionRef.current;
      if (sec) {
        const rect = sec.getBoundingClientRect();
        const scrollable = Math.max(1, sec.offsetHeight - window.innerHeight);
        const raw = Math.min(1, Math.max(0, -rect.top / scrollable));
        smooth += (raw - smooth) * (1 - Math.exp(-12 * dt));
        setProgress(smooth);
        const idx = Math.min(
          steps.length - 1,
          Math.max(0, Math.floor(smooth * steps.length * 0.999))
        );
        setActiveIdx(idx);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [steps.length]);

  return (
    <section
      id="architecture"
      ref={sectionRef}
      className="section section-dark arch-sticky-section"
    >
      <div className="arch-sticky-stage">
        <div className="content-wrap">
          <div className="section-heading-row" style={{ marginBottom: "36px" }}>
            <div>
              <p className="section-label">03 // INFRASTRUCTURE TOPOLOGY</p>
              <SectionTitleMotion leading="HOW IT" accent="ROUTES." variant="split" />
            </div>
            <div style={{ maxWidth: "400px" }}>
              <p className="section-intro">
                {steps[activeIdx]?.text}
              </p>
              <div
                style={{
                  marginTop: "12px",
                  fontFamily: "var(--mono)",
                  fontSize: "11px",
                  color: "var(--orange)",
                }}
              >
                STEP {String(activeIdx + 1).padStart(2, "0")} / {String(steps.length).padStart(2, "0")} — SCROLL TO TRACE PACKET
              </div>
            </div>
          </div>

          {/* Flowing Pipeline Progress Line */}
          <div className="flow-track" aria-hidden="true">
            <div
              className="flow-track-fill"
              style={{ width: `${Math.min(100, progress * 100)}%` }}
            />
          </div>

          {/* Flowchart Nodes */}
          <div className="flow-grid">
            {steps.map((node, idx) => {
              const isActive = idx === activeIdx;
              const isPassed = idx < activeIdx;
              return (
                <div
                  key={node.title}
                  className={`flow-node${isActive ? " is-active" : ""}${
                    isPassed ? " is-passed" : ""
                  }`}
                >
                  <div className="flow-node-top">
                    <span className="flow-num">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="flow-arrow-pill">
                      {idx < steps.length - 1 ? "→" : "●"}
                    </span>
                  </div>
                  <h3>{node.title}</h3>
                  <p>{node.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
