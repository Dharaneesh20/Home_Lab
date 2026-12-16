import React, { useMemo } from "react";
import type { GitHubCommit } from "../types";

interface CommitGraphProps {
  commits: GitHubCommit[];
}

const LANE_COLORS = [
  "#4ec9b0",
  "#569cd6",
  "#c586c0",
  "#dcdcaa",
  "#ce9178",
  "#9cdcfe",
];

const ROW_HEIGHT = 36;
const LANE_WIDTH = 16;
const LEFT_PAD = 12;

interface RowLayout {
  commit: GitHubCommit;
  lane: number;
  maxLanes: number;
  continuingLanes: number[];
  connections: { fromLane: number; toLane: number; color: string }[];
}

function computeGraphLayout(commits: GitHubCommit[]): { rows: RowLayout[]; maxLanes: number } {
  const lanes: (string | null)[] = [];
  const rows: RowLayout[] = [];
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

    // Track lanes that continue straight through this row (excluding current commit's lane)
    const continuingLanes: number[] = [];
    for (let i = 0; i < lanes.length; i++) {
      if (i !== lane && lanes[i] !== null) {
        continuingLanes.push(i);
      }
    }

    // Clear any duplicate lanes pointing to this commit (merge convergence)
    const connections: { fromLane: number; toLane: number; color: string }[] = [];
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

    // Trim trailing nulls
    while (lanes.length > 1 && lanes[lanes.length - 1] === null) {
      lanes.pop();
    }

    maxLanes = Math.max(maxLanes, lanes.length, lane + 1);
    rows.push({
      commit,
      lane,
      maxLanes,
      continuingLanes,
      connections,
    });
  }

  return { rows, maxLanes };
}

function formatDate(iso: string): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
}

export const CommitGraph: React.FC<CommitGraphProps> = ({ commits }) => {
  const { rows, maxLanes } = useMemo(() => computeGraphLayout(commits), [commits]);
  const graphWidth = LEFT_PAD * 2 + maxLanes * LANE_WIDTH;

  if (commits.length === 0) {
    return <div className="text-xs text-[#858585] italic">No commits available.</div>;
  }

  return (
    <div className="border border-[#3c3c3c] rounded bg-[#1e1e1e] overflow-x-auto">
      <div className="min-w-[600px]">
        {rows.map((row) => {
          const cx = LEFT_PAD + row.lane * LANE_WIDTH;
          const cy = ROW_HEIGHT / 2;
          const nodeColor = LANE_COLORS[row.lane % LANE_COLORS.length];

          return (
            <div
              key={row.commit.sha}
              className="flex items-center hover:bg-[#2a2d2e] border-b border-[#3c3c3c]/30 last:border-b-0 text-xs"
              style={{ height: ROW_HEIGHT }}
            >
              <svg
                width={graphWidth}
                height={ROW_HEIGHT}
                className="shrink-0"
                aria-hidden="true"
              >
                {/* Continuing vertical lanes */}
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
                      opacity={0.7}
                    />
                  );
                })}

                {/* Incoming line from top into commit node */}
                <line
                  x1={cx}
                  y1={0}
                  x2={cx}
                  y2={cy}
                  stroke={nodeColor}
                  strokeWidth={2}
                  opacity={0.85}
                />

                {/* Outgoing connections to parents */}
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

                {/* Commit node */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={4.5}
                  fill="#1e1e1e"
                  stroke={nodeColor}
                  strokeWidth={2.5}
                />
              </svg>

              <div className="flex-1 flex items-center justify-between gap-3 pr-3 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  {row.commit.branches &&
                    row.commit.branches.map((b) => (
                      <span
                        key={b}
                        className="px-1.5 py-0.5 text-[10px] rounded bg-[#094771] text-[#9cdcfe] border border-[#007acc]/50 shrink-0"
                      >
                        {b}
                      </span>
                    ))}
                  <span className="truncate text-[#cccccc]" title={row.commit.message}>
                    {row.commit.message}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-[11px] text-[#858585]">
                  <span className="hidden sm:inline truncate max-w-[120px]">{row.commit.author}</span>
                  <span className="hidden md:inline">{formatDate(row.commit.date)}</span>
                  <code className="px-1.5 py-0.5 bg-[#252526] border border-[#3c3c3c] rounded text-[#dcdcaa]">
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
};
