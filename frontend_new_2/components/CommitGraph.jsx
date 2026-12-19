"use client";

import { useMemo } from "react";
import { formatDate } from "../lib/api";

const LANE_COLORS = [
  "#ff4d1f",
  "#0a0a0a",
  "#1d4ed8",
  "#15803d",
  "#7c3aed",
  "#b45309",
];

const ROW_HEIGHT = 44;
const LANE_WIDTH = 18;
const LEFT_PAD = 14;

function computeGraphLayout(commits) {
  const lanes = [];
  const rows = [];
  let maxLanes = 1;

  for (const commit of commits) {
    let lane = lanes.indexOf(commit.sha);
    if (lane === -1) {
      const free = lanes.indexOf(null);
      if (free !== -1) {
        lane = free;
      } else {
        lane = lanes.length;
        lanes.push(commit.sha);
      }
    }

    const continuingLanes = [];
    for (let i = 0; i < lanes.length; i++) {
      if (i !== lane && lanes[i] !== null) {
        continuingLanes.push(i);
      }
    }

    const connections = [];
    for (let i = 0; i < lanes.length; i++) {
      if (i !== lane && lanes[i] === commit.sha) {
        lanes[i] = null;
      }
    }

    const parents = commit.parents || [];
    if (parents.length > 0) {
      const firstParent = parents[0];
      const existingFirst = lanes.indexOf(firstParent);
      if (existingFirst !== -1 && existingFirst !== lane) {
        connections.push({
          fromLane: lane,
          toLane: existingFirst,
          color: LANE_COLORS[lane % LANE_COLORS.length],
        });
        lanes[lane] = null;
      } else {
        lanes[lane] = firstParent;
        connections.push({
          fromLane: lane,
          toLane: lane,
          color: LANE_COLORS[lane % LANE_COLORS.length],
        });
      }

      for (let p = 1; p < parents.length; p++) {
        const parentSha = parents[p];
        let pLane = lanes.indexOf(parentSha);
        if (pLane === -1) {
          const free = lanes.indexOf(null);
          if (free !== -1) {
            pLane = free;
          } else {
            pLane = lanes.length;
            lanes.push(null);
          }
          lanes[pLane] = parentSha;
        }
        connections.push({
          fromLane: lane,
          toLane: pLane,
          color: LANE_COLORS[pLane % LANE_COLORS.length],
        });
      }
    } else {
      lanes[lane] = null;
    }

    while (lanes.length > 1 && lanes[lanes.length - 1] === null) {
      lanes.pop();
    }

    maxLanes = Math.max(maxLanes, lanes.length, lane + 1);
    rows.push({ commit, lane, maxLanes, continuingLanes, connections });
  }

  return { rows, maxLanes };
}

export function CommitGraph({ commits }) {
  const { rows, maxLanes } = useMemo(
    () => computeGraphLayout(commits || []),
    [commits]
  );
  const graphWidth = LEFT_PAD * 2 + maxLanes * LANE_WIDTH;

  if (!commits || commits.length === 0) {
    return (
      <p style={{ fontFamily: "var(--mono)", fontSize: "12px", color: "var(--muted)" }}>
        No commits available.
      </p>
    );
  }

  return (
    <div style={{ border: "1px solid var(--line)", background: "#fff", overflowX: "auto" }}>
      <div style={{ minWidth: "560px" }}>
        {rows.map((row) => {
          const cx = LEFT_PAD + row.lane * LANE_WIDTH;
          const cy = ROW_HEIGHT / 2;
          const nodeColor = LANE_COLORS[row.lane % LANE_COLORS.length];

          return (
            <div
              key={row.commit.sha}
              style={{
                display: "flex",
                alignItems: "center",
                height: ROW_HEIGHT,
                borderBottom: "1px solid var(--line)",
                fontFamily: "var(--mono)",
                fontSize: "12px",
              }}
            >
              <svg width={graphWidth} height={ROW_HEIGHT} style={{ flexShrink: 0 }} aria-hidden="true">
                {row.continuingLanes.map((cl) => {
                  const x = LEFT_PAD + cl * LANE_WIDTH;
                  return (
                    <line
                      key={`cont-${cl}`}
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={ROW_HEIGHT}
                      stroke={LANE_COLORS[cl % LANE_COLORS.length]}
                      strokeWidth={2}
                      opacity={0.65}
                    />
                  );
                })}

                <line
                  x1={cx}
                  y1={0}
                  x2={cx}
                  y2={cy}
                  stroke={nodeColor}
                  strokeWidth={2}
                  opacity={0.85}
                />

                {row.connections.map((conn, idx) => {
                  const x1 = LEFT_PAD + conn.fromLane * LANE_WIDTH;
                  const x2 = LEFT_PAD + conn.toLane * LANE_WIDTH;
                  if (x1 === x2) {
                    return (
                      <line
                        key={`conn-${idx}`}
                        x1={x1}
                        y1={cy}
                        x2={x2}
                        y2={ROW_HEIGHT}
                        stroke={conn.color}
                        strokeWidth={2}
                        opacity={0.85}
                      />
                    );
                  }
                  return (
                    <path
                      key={`conn-${idx}`}
                      d={`M ${x1} ${cy} C ${x1} ${ROW_HEIGHT}, ${x2} ${cy}, ${x2} ${ROW_HEIGHT}`}
                      fill="none"
                      stroke={conn.color}
                      strokeWidth={2}
                      opacity={0.85}
                    />
                  );
                })}

                <circle
                  cx={cx}
                  cy={cy}
                  r={4.5}
                  fill="#ffffff"
                  stroke={nodeColor}
                  strokeWidth={2.5}
                />
              </svg>

              <div
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  paddingRight: "14px",
                  minWidth: 0,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                  {(row.commit.branches || []).map((b) => (
                    <span
                      key={b}
                      style={{
                        padding: "2px 6px",
                        fontSize: "10px",
                        background: "var(--orange)",
                        color: "var(--paper)",
                        fontWeight: 600,
                        flexShrink: 0,
                      }}
                    >
                      {b}
                    </span>
                  ))}
                  <span
                    title={row.commit.message}
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      color: "var(--ink)",
                    }}
                  >
                    {row.commit.message}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    flexShrink: 0,
                    fontSize: "11px",
                    color: "var(--muted)",
                  }}
                >
                  <span>{row.commit.author}</span>
                  <span>{formatDate(row.commit.date)}</span>
                  <code
                    style={{
                      padding: "2px 6px",
                      border: "1px solid var(--line)",
                      background: "var(--paper)",
                      color: "var(--ink)",
                    }}
                  >
                    {row.commit.short_sha}
                  </code>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
