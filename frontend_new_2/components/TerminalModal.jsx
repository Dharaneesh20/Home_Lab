"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const COMMANDS = [
  "help",
  "ls",
  "status",
  "github",
  "open",
  "live",
  "goto",
  "whoami",
  "refresh",
  "clear",
  "exit",
];

export function TerminalModal({
  open,
  projects = [],
  home = null,
  githubProfile = null,
  onClose,
  onRefresh,
}) {
  const router = useRouter();
  const [lines, setLines] = useState([
    { text: "HOMELAB WORKSTATION CLI v2.0 — type 'help' or click a command below.", tone: "accent" },
  ]);
  const [input, setInput] = useState("");
  const [history, setHistory] = useState([]);
  const [histIdx, setHistIdx] = useState(-1);
  const outRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (outRef.current) outRef.current.scrollTop = outRef.current.scrollHeight;
  }, [lines]);

  if (!open) return null;

  const push = (text, tone = "normal") =>
    setLines((prev) => [...prev, { text, tone }]);

  const runCmd = async (raw) => {
    const cmd = raw.trim();
    if (!cmd) return;
    setHistory((prev) => [cmd, ...prev.slice(0, 29)]);
    setHistIdx(-1);
    push(`$ ${cmd}`, "cmd");

    const [headRaw, arg] = cmd.split(/\s+/, 2);
    const head = headRaw.toLowerCase();

    if (head === "help") {
      push("Available commands:", "accent");
      push("  ls              List all registered projects & live status");
      push("  status          Show tunnel & workstation health summary");
      push("  github          Show Dharaneesh20 GitHub telemetry");
      push("  open <slug>     Open project detail & commit graph page");
      push("  live <slug>     Launch live proxied app (/p/<slug>/)");
      push("  goto <section>  Jump to: top | projects | activity | architecture");
      push("  whoami          About this self-hosted workstation");
      push("  refresh         Re-fetch live catalog & GitHub data");
      push("  clear / exit    Clear screen or close terminal");
    } else if (head === "clear") {
      setLines([]);
    } else if (head === "exit") {
      onClose();
    } else if (head === "whoami") {
      push("Dharaneesh20 // Self-Hosted Developer Workstation", "accent");
      push("Stack: FastAPI (:7000) + MongoDB + Next.js + Cloudflare Quick Tunnel");
    } else if (head === "status") {
      const liveCount = home?.live_count ?? projects.filter((p) => p.is_live).length;
      const totalCount = home?.total_count ?? projects.length;
      const tun = (home?.tunnel_status || "unknown").toUpperCase();
      push(`Tunnel Status : ${tun}`, tun === "RUNNING" ? "ok" : "accent");
      push(`Live Services : ${liveCount} / ${totalCount} online`);
      if (githubProfile?.fetched_at) {
        push(`GitHub Sync   : ${new Date(githubProfile.fetched_at).toLocaleString()}`);
      }
    } else if (head === "github") {
      if (!githubProfile) {
        push("GitHub profile telemetry not loaded yet. Try 'refresh'.", "err");
      } else {
        push(`User          : @${githubProfile.username}`, "accent");
        push(`Stars / Repos : ${githubProfile.total_stars} stars · ${githubProfile.public_repos} repos`);
        push(`PRs / Commits : ${githubProfile.prs} PRs · ${githubProfile.commits} commits`);
        push(`Contributions : ${githubProfile.total_contributions} (Streak: ${githubProfile.current_streak}d, Best: ${githubProfile.longest_streak}d)`, "ok");
      }
    } else if (head === "ls") {
      if (!projects.length) {
        push("No projects registered.", "muted");
      } else {
        projects.forEach((p) => {
          const badge = p.is_live ? "[LIVE]   " : "[OFFLINE]";
          push(`${badge} ${p.slug.padEnd(16, " ")} — ${p.name}`, p.is_live ? "ok" : "normal");
        });
      }
    } else if (head === "open" && arg) {
      const target = projects.find((p) => p.slug === arg);
      if (!target) push(`Project '${arg}' not found.`, "err");
      else {
        onClose();
        router.push(`/projects/${encodeURIComponent(arg)}`);
      }
    } else if (head === "live" && arg) {
      const target = projects.find((p) => p.slug === arg);
      if (!target) push(`Project '${arg}' not found.`, "err");
      else if (!target.is_live) push(`Project '${arg}' is currently offline.`, "err");
      else {
        push(`Opening /p/${target.slug}/ ...`, "ok");
        window.open(`/p/${encodeURIComponent(target.slug)}/`, "_blank");
      }
    } else if (head === "goto" && arg) {
      const id = arg.toLowerCase() === "arch" ? "architecture" : arg.toLowerCase();
      onClose();
      if (id === "top" || id === "home") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }
    } else if (head === "refresh") {
      push("Refreshing workstation catalog...", "muted");
      await onRefresh();
      push("Workstation data refreshed.", "ok");
    } else {
      push(`Unknown command: '${head}'. Type 'help' for a list of commands.`, "err");
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx = Math.min(history.length - 1, histIdx + 1);
      setHistIdx(nextIdx);
      setInput(history[nextIdx]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx <= 0) {
        setHistIdx(-1);
        setInput("");
      } else {
        const nextIdx = histIdx - 1;
        setHistIdx(nextIdx);
        setInput(history[nextIdx]);
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const parts = input.split(/\s+/);
      if (parts.length === 1) {
        const match = COMMANDS.find((c) => c.startsWith(parts[0].toLowerCase()));
        if (match) setInput(match + (match === "open" || match === "live" || match === "goto" ? " " : ""));
      } else if (parts.length === 2 && (parts[0] === "open" || parts[0] === "live")) {
        const match = projects.find((p) => p.slug.startsWith(parts[1].toLowerCase()));
        if (match) setInput(`${parts[0]} ${match.slug}`);
      }
    }
  };

  const toneColor = (tone) => {
    if (tone === "accent") return "var(--orange)";
    if (tone === "ok") return "#4ade80";
    if (tone === "err") return "#f87171";
    if (tone === "muted") return "#8c8780";
    if (tone === "cmd") return "#93c5fd";
    return "var(--paper)";
  };

  return (
    <div
      className="term-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Workstation terminal"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="term-modal" style={{ height: "min(540px, 84dvh)" }}>
        <div className="term-bar">
          <span>visitor@dharaneesh-homelab:~</span>
          <button
            type="button"
            onClick={onClose}
            style={{ background: "none", border: 0, color: "#ff4d1f", fontWeight: 700 }}
          >
            [ESC / CLOSE]
          </button>
        </div>

        {/* Quick Command Pills */}
        <div
          style={{
            display: "flex",
            gap: "6px",
            flexWrap: "wrap",
            padding: "8px 16px",
            borderBottom: "1px solid var(--line-dark)",
            background: "#121212",
          }}
        >
          {["help", "ls", "status", "github", "refresh", "clear"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => runCmd(c)}
              style={{
                padding: "3px 10px",
                border: "1px solid var(--line-dark)",
                background: "#1a1a1a",
                color: "var(--paper)",
                fontFamily: "var(--mono)",
                fontSize: "10px",
                textTransform: "uppercase",
              }}
            >
              {c}
            </button>
          ))}
        </div>

        <ul ref={outRef} className="term-out" style={{ whiteSpace: "pre-wrap" }}>
          {lines.map((l, i) => (
            <li key={i} style={{ color: toneColor(l.tone) }}>
              {l.text}
            </li>
          ))}
        </ul>

        <form
          className="term-in-row"
          onSubmit={(e) => {
            e.preventDefault();
            runCmd(input);
            setInput("");
          }}
        >
          <span style={{ color: "var(--orange)" }}>~$</span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="help, ls, status, github, open <slug>, live <slug> (Tab to autocomplete)"
            aria-label="Terminal command"
          />
        </form>
      </div>
    </div>
  );
}
