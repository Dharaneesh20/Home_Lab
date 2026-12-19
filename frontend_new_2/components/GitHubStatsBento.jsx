"use client";

import { Flame, GitCommit, GitFork, GitPullRequest, Star, Trophy, Users, Calendar } from "lucide-react";
import { formatDate, formatDateTime } from "../lib/api";

const CELL_COLORS = [
  "#161b22", // level 0
  "#0e4429", // level 1
  "#006d32", // level 2
  "#26a641", // level 3
  "#39d353", // level 4
];

export function GitHubStatsBento({ stats }) {
  if (!stats) return null;

  const weeks = stats.weeks || [];
  const username = stats.username || "Dharaneesh20";

  return (
    <div className="gh-bento-root">
      {/* Top Bento Grid */}
      <div className="gh-bento-grid">
        {/* Column 1: Total Stars + Public Repos */}
        <div className="gh-bento-col">
          <div
            className="gh-bento-card gh-stars-card"
            style={{
              borderRadius: "14px",
              border: "1px solid rgba(250, 204, 21, 0.25)",
              background: "linear-gradient(145deg, rgba(250, 204, 21, 0.14), rgba(10, 10, 10, 0.95))",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", gap: "4px", color: "#facc15" }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} size={18} fill="#facc15" />
              ))}
            </div>
            <div>
              <div style={{ fontSize: "14px", color: "#e5e5e5", marginBottom: "6px" }}>
                Total Stars
              </div>
              <div className="gh-num-lg" style={{ color: "#facc15" }}>
                {stats.total_stars ?? 0}
              </div>
            </div>
          </div>

          <div
            className="gh-bento-card"
            style={{
              padding: "16px 20px",
              borderRadius: "14px",
              border: "1px solid rgba(56, 189, 248, 0.22)",
              background: "linear-gradient(145deg, rgba(30, 58, 138, 0.22), rgba(10, 10, 10, 0.95))",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span style={{ fontSize: "13px", color: "#cbd5e1" }}>Public Repos</span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                fontFamily: "var(--display)",
                fontSize: "26px",
                fontWeight: 700,
                color: "#60a5fa",
              }}
            >
              <GitFork size={18} />
              {stats.public_repos ?? 0}
            </span>
          </div>
        </div>

        {/* Column 2: PRs + Followers + Commits */}
        <div className="gh-bento-col">
          <div className="gh-bento-pair">
            <div
              className="gh-bento-card"
              style={{
                padding: "16px",
                borderRadius: "14px",
                border: "1px solid rgba(244, 114, 182, 0.25)",
                background: "linear-gradient(145deg, rgba(244, 114, 182, 0.14), rgba(10, 10, 10, 0.95))",
              }}
            >
              <GitPullRequest size={16} color="#f472b6" />
              <div style={{ fontSize: "12px", color: "#d4d4d8", marginTop: "8px" }}>
                PRs
              </div>
              <div
                style={{
                  fontFamily: "var(--display)",
                  fontSize: "28px",
                  fontWeight: 700,
                  color: "#f472b6",
                }}
              >
                {stats.prs ?? 0}
              </div>
            </div>

            <div
              className="gh-bento-card"
              style={{
                padding: "16px",
                borderRadius: "14px",
                border: "1px solid rgba(248, 113, 113, 0.25)",
                background: "linear-gradient(145deg, rgba(248, 113, 113, 0.14), rgba(10, 10, 10, 0.95))",
              }}
            >
              <Users size={16} color="#f87171" />
              <div style={{ fontSize: "12px", color: "#d4d4d8", marginTop: "8px" }}>
                Followers
              </div>
              <div
                style={{
                  fontFamily: "var(--display)",
                  fontSize: "28px",
                  fontWeight: 700,
                  color: "#f87171",
                }}
              >
                {stats.followers ?? 0}
              </div>
            </div>
          </div>

          <div
            className="gh-bento-card gh-commits-card"
            style={{
              borderRadius: "14px",
              border: "1px solid rgba(57, 211, 83, 0.25)",
              background: "linear-gradient(145deg, rgba(16, 185, 129, 0.14), rgba(10, 10, 10, 0.95))",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "10px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <GitCommit size={20} color="#39d353" />
              <span style={{ fontSize: "15px", fontWeight: 600, color: "#f4f4f5" }}>
                Commits
              </span>
            </div>
            <div className="gh-num-lg" style={{ color: "#39d353", textAlign: "right" }}>
              {stats.commits ?? 0}
            </div>
          </div>
        </div>

        {/* Column 3: Total Contributions + Longest Streak */}
        <div className="gh-bento-col">
          <div
            className="gh-bento-card"
            style={{
              padding: "18px",
              borderRadius: "14px",
              border: "1px solid rgba(96, 165, 250, 0.25)",
              background: "linear-gradient(145deg, rgba(59, 130, 246, 0.14), rgba(10, 10, 10, 0.95))",
              textAlign: "center",
            }}
          >
            <Calendar size={20} color="#60a5fa" style={{ margin: "0 auto 8px" }} />
            <div style={{ fontSize: "12px", color: "#cbd5e1" }}>Total Contributions</div>
            <div className="gh-num-md" style={{ color: "#60a5fa", margin: "4px 0" }}>
              {stats.total_contributions ?? 0}
            </div>
            <div style={{ fontFamily: "var(--mono)", fontSize: "10px", color: "#8c8780" }}>
              {stats.date_range_start ? `${formatDate(stats.date_range_start)} - Present` : "Last 12 months"}
            </div>
          </div>

          <div
            className="gh-bento-card"
            style={{
              padding: "18px",
              borderRadius: "14px",
              border: "1px solid rgba(250, 204, 21, 0.22)",
              background: "linear-gradient(145deg, rgba(234, 179, 8, 0.12), rgba(10, 10, 10, 0.95))",
              textAlign: "center",
            }}
          >
            <Trophy size={20} color="#facc15" style={{ margin: "0 auto 8px" }} />
            <div style={{ fontSize: "12px", color: "#cbd5e1" }}>Longest Streak</div>
            <div className="gh-num-md" style={{ color: "#facc15", margin: "4px 0" }}>
              {stats.longest_streak ?? 0}
            </div>
            <div style={{ fontFamily: "var(--mono)", fontSize: "10px", color: "#8c8780" }}>
              {stats.longest_streak_start
                ? `${formatDate(stats.longest_streak_start)} - ${formatDate(stats.longest_streak_end)}`
                : "—"}
            </div>
          </div>
        </div>

        {/* Column 4: Current Streak */}
        <div
          className="gh-bento-card gh-streak-card"
          style={{
            borderRadius: "14px",
            border: "1px solid rgba(255, 77, 31, 0.32)",
            background: "linear-gradient(145deg, rgba(255, 77, 31, 0.16), rgba(10, 10, 10, 0.96))",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
          }}
        >
          <Flame size={30} color="#ff4d1f" style={{ marginBottom: "10px" }} />
          <div style={{ fontSize: "14px", color: "#e5e5e5", marginBottom: "6px" }}>
            Current Streak
          </div>
          <div className="gh-num-xl" style={{ color: "#ff4d1f", marginBottom: "8px" }}>
            {stats.current_streak ?? 0}
          </div>
          <div style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "#8c8780" }}>
            {stats.current_streak_start
              ? `${formatDate(stats.current_streak_start)} - Present`
              : "No active streak"}
          </div>
        </div>
      </div>

      {/* Contribution Graph Heatmap */}
      <div
        className="gh-heatmap-card"
        style={{
          borderRadius: "14px",
          border: "1px solid rgba(57, 211, 83, 0.25)",
          background: "linear-gradient(180deg, rgba(16, 185, 129, 0.08), rgba(10, 10, 10, 0.96))",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "14px",
          }}
        >
          <a
            href={stats.html_url || `https://github.com/${username}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: "15px", fontWeight: 700, color: "#f4f4f5" }}
          >
            {username}&apos;s Contribution Graph ↗
          </a>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontFamily: "var(--mono)",
              fontSize: "11px",
              color: "#aaa59d",
            }}
          >
            <span>Less</span>
            {CELL_COLORS.map((bg, i) => (
              <span
                key={i}
                style={{
                  width: "12px",
                  height: "12px",
                  borderRadius: "3px",
                  background: bg,
                  display: "inline-block",
                  border: "1px solid rgba(255,255,255,0.06)",
                }}
              />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="gh-heatmap-scroll">
          <div className="gh-heatmap-weeks">
            {weeks.map((week, wIdx) => (
              <div key={wIdx} className="gh-heatmap-week">
                {week.map((day) => (
                  <div
                    key={day.date}
                    className="gh-cell"
                    title={`${day.count} contribution${day.count === 1 ? "" : "s"} on ${day.date}`}
                    style={{
                      borderRadius: "3px",
                      background: CELL_COLORS[day.level] || CELL_COLORS[0],
                      border: "1px solid rgba(255,255,255,0.05)",
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            marginTop: "12px",
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
            fontFamily: "var(--mono)",
            fontSize: "11px",
            color: "#8c8780",
          }}
        >
          <span>
            Last updated: {stats.fetched_at ? formatDateTime(stats.fetched_at) : "Never"}
          </span>
          {stats.stale && (
            <span style={{ color: "var(--orange)" }}>
              Cached snapshot (GitHub rate-limited)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
