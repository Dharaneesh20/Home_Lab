"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "../../components/AdminShell";
import { LiveLogModal } from "../../components/LiveLogModal";
import { adminApi, copyText, getAdminWsUrl } from "../../lib/adminApi";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState([]);
  const [tunnel, setTunnel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Cron & wake-up delay
  const [cronEnabled, setCronEnabled] = useState(false);
  const [cronTime, setCronTime] = useState("04:00");
  const [notifyDelay, setNotifyDelay] = useState(15);
  const [cronMsg, setCronMsg] = useState("");

  // GitHub Profile Sync Cron
  const [ghUsername, setGhUsername] = useState("Dharaneesh20");
  const [ghSyncEnabled, setGhSyncEnabled] = useState(true);
  const [ghIntervalMin, setGhIntervalMin] = useState(60);
  const [ghLastUpdated, setGhLastUpdated] = useState("");
  const [ghMsg, setGhMsg] = useState("");
  const [ghSyncing, setGhSyncing] = useState(false);

  // Tunnel logs
  const [logCount, setLogCount] = useState(100);
  const [tunnelLogs, setTunnelLogs] = useState([]);
  const [logLoading, setLogLoading] = useState(false);
  const [logError, setLogError] = useState("");
  const [liveMode, setLiveMode] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const wsRef = useRef(null);
  const logBoxRef = useRef(null);

  const stopLiveLogs = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setLiveMode(false);
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stopLiveLogs();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stopLiveLogs();
    };
  }, [stopLiveLogs]);

  const load = useCallback(async () => {
    try {
      const [projRes, tunRes, setRes] = await Promise.all([
        adminApi("/projects"),
        adminApi("/tunnel"),
        adminApi("/settings"),
      ]);
      setProjects(projRes.projects || []);
      setTunnel(tunRes);
      setCronEnabled(Boolean(setRes.tunnel_cron_enabled));
      setCronTime(setRes.tunnel_cron_time || "04:00");
      setNotifyDelay(setRes.tunnel_notify_delay_seconds ?? 15);
      setGhUsername(setRes.github_username || "Dharaneesh20");
      setGhSyncEnabled(setRes.github_sync_enabled ?? true);
      setGhIntervalMin(setRes.github_sync_interval_minutes ?? 60);
      fetch("/api/public/github-profile")
        .then((r) => (r.ok ? r.json() : null))
        .then((gp) => {
          if (gp?.fetched_at) setGhLastUpdated(gp.fetched_at);
        })
        .catch(() => {});
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        router.replace("/admin/login");
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (logBoxRef.current) {
      logBoxRef.current.scrollTop = logBoxRef.current.scrollHeight;
    }
  }, [tunnelLogs]);

  const handleRestartTunnel = async () => {
    const t = await adminApi("/tunnel/restart", { method: "POST" });
    setTunnel(t);
  };

  const handleStopTunnel = async () => {
    const t = await adminApi("/tunnel/stop", { method: "POST" });
    setTunnel(t);
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    setCronMsg("");
    try {
      await adminApi("/settings", {
        method: "PUT",
        body: JSON.stringify({
          tunnel_cron_enabled: cronEnabled,
          tunnel_cron_time: cronTime,
          tunnel_notify_delay_seconds: notifyDelay,
        }),
      });
      setCronMsg("Schedule saved.");
    } catch (err) {
      setCronMsg(err.message);
    }
  };

  const handleSaveGithubCron = async (e) => {
    e.preventDefault();
    setGhMsg("");
    try {
      await adminApi("/settings", {
        method: "PUT",
        body: JSON.stringify({
          github_username: ghUsername,
          github_sync_enabled: ghSyncEnabled,
          github_sync_interval_minutes: Number(ghIntervalMin),
        }),
      });
      setGhMsg("GitHub sync schedule saved.");
    } catch (err) {
      setGhMsg(err.message);
    }
  };

  const handleSyncGithubNow = async () => {
    setGhSyncing(true);
    setGhMsg("");
    try {
      await adminApi("/settings", {
        method: "PUT",
        body: JSON.stringify({ github_username: ghUsername }),
      });
      const res = await adminApi("/github-profile/sync", { method: "POST" });
      if (res.fetched_at) setGhLastUpdated(res.fetched_at);
      setGhMsg(
        res.error
          ? `Sync warning: ${res.error}`
          : `Synced ${res.username} (${res.total_contributions} contributions).`
      );
    } catch (err) {
      setGhMsg(err.message);
    } finally {
      setGhSyncing(false);
    }
  };

  const fetchTunnelLogs = async () => {
    setLogLoading(true);
    setLogError("");
    try {
      const res = await adminApi(`/tunnel/logs?lines=${logCount}`);
      setTunnelLogs(res.lines || []);
    } catch (err) {
      setLogError(err.message);
    } finally {
      setLogLoading(false);
    }
  };

  const startLiveTunnelLogs = () => {
    stopLiveLogs();
    setLogError("");
    const ws = new WebSocket(getAdminWsUrl(`/api/admin/tunnel/logs/ws?lines=${logCount}`));
    wsRef.current = ws;
    setLiveMode(true);

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "snapshot" && Array.isArray(msg.lines)) {
          setTunnelLogs(msg.lines);
        } else if (msg.type === "line" && typeof msg.line === "string") {
          setTunnelLogs((prev) => [...prev.slice(-500), msg.line]);
        }
      } catch {
        // ignore
      }
    };
    ws.onerror = () => {
      setLogError("Tunnel live log WebSocket disconnected");
      setLiveMode(false);
    };
    ws.onclose = () => {
      setLiveMode(false);
      wsRef.current = null;
    };
  };

  const handleDeleteProject = async (slug) => {
    if (!confirm(`Delete project '${slug}'?`)) return;
    await adminApi(`/projects/${encodeURIComponent(slug)}`, { method: "DELETE" });
    load();
  };

  if (loading) {
    return (
      <AdminShell>
        <section className="section section-paper">
          <div className="content-wrap">
            <p className="section-label">OPERATIONS</p>
            <h1 className="section-title">
              LOADING<em>...</em>
            </h1>
          </div>
        </section>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      {/* Overview Header & Metrics */}
      <section
        className="section section-paper"
        style={{ paddingTop: "56px", paddingBottom: "48px" }}
      >
        <div className="content-wrap">
          <div className="section-heading-row" style={{ marginBottom: "32px" }}>
            <div>
              <p className="section-label">FLEET OVERVIEW</p>
              <h1
                className="section-title"
                style={{ fontSize: "clamp(42px, 6vw, 76px)" }}
              >
                CONTROL <em>CENTER</em>.
              </h1>
            </div>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <Link href="/admin/projects/new" className="button button-orange">
                <span>New Project</span>
                <span>+</span>
              </Link>
              <button type="button" className="button button-dark" onClick={load}>
                Refresh
              </button>
            </div>
          </div>

          <div className="metrics-grid">
            <div className="metric">
              <strong>{projects.length}</strong>
              <p>Total configured projects.</p>
            </div>
            <div className="metric">
              <strong>{tunnel?.status?.toUpperCase() || "STOPPED"}</strong>
              <p>Cloudflare Quick Tunnel state.</p>
            </div>
            <div className="metric">
              <strong>{tunnel?.uptime_seconds ?? 0}s</strong>
              <p>Current tunnel session uptime.</p>
            </div>
            <div className="metric">
              <strong>{tunnel?.restart_count ?? 0}</strong>
              <p>Automatic recovery restarts.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Tunnel Control + Cron + Tunnel Logs */}
      <section
        className="section section-dark"
        style={{ paddingTop: "56px", paddingBottom: "56px" }}
      >
        <div className="content-wrap" style={{ display: "grid", gap: "28px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end",
              flexWrap: "wrap",
              gap: "16px",
            }}
          >
            <div>
              <p className="section-label">CLOUDFLARE QUICK TUNNEL</p>
              <h2
                className="section-title"
                style={{ fontSize: "clamp(32px, 4.5vw, 54px)" }}
              >
                TUNNEL <em>LINK</em>.
              </h2>
            </div>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={handleRestartTunnel}
                className="button button-orange"
              >
                Re-run / New URL ↻
              </button>
              <button
                type="button"
                onClick={handleStopTunnel}
                className="button button-paper"
              >
                Stop Tunnel
              </button>
            </div>
          </div>

          {/* Public URL Box */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "14px",
              flexWrap: "wrap",
              padding: "16px",
              border: "1px solid var(--line-dark)",
              background: "#141414",
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontFamily: "var(--mono)",
                  fontSize: "10px",
                  color: "#8c8780",
                  marginBottom: "4px",
                }}
              >
                CURRENT PUBLIC URL
              </div>
              <div
                onClick={async () => {
                  if (!tunnel?.url) return;
                  await copyText(tunnel.url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                title={tunnel?.url ? "Click to copy URL" : undefined}
                style={{
                  fontFamily: "var(--mono)",
                  fontSize: "14px",
                  color: "var(--paper)",
                  userSelect: "all",
                  cursor: tunnel?.url ? "pointer" : "default",
                  wordBreak: "break-all",
                }}
              >
                {tunnel?.url || "Not active"}
              </div>
            </div>
            {tunnel?.url && (
              <button
                type="button"
                className="button button-paper"
                style={{ minHeight: "40px" }}
                onClick={async () => {
                  await copyText(tunnel.url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "Copied ✓" : "Copy URL"}
              </button>
            )}
          </div>

          {tunnel?.last_error && (
            <div
              style={{
                padding: "12px 14px",
                border: "1px solid var(--orange)",
                background: "rgba(255, 77, 31, 0.12)",
                fontFamily: "var(--mono)",
                fontSize: "12px",
                color: "#ffb4a2",
              }}
            >
              Last error: {tunnel.last_error}
            </div>
          )}

          {/* Auto-Refresh Cron Schedule + Delay Slider */}
          <form
            onSubmit={handleSaveSchedule}
            style={{
              border: "1px solid var(--line-dark)",
              padding: "20px",
              background: "#121212",
              display: "grid",
              gap: "16px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <span className="section-label" style={{ margin: 0 }}>
                DAILY AUTO-REFRESH CRON &amp; TELEGRAM DELAY
              </span>
              {cronMsg && (
                <span
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: "12px",
                    color: "var(--orange)",
                  }}
                >
                  {cronMsg}
                </span>
              )}
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "24px",
                alignItems: "center",
              }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontFamily: "var(--mono)",
                  fontSize: "12px",
                }}
              >
                <input
                  type="checkbox"
                  checked={cronEnabled}
                  onChange={(e) => setCronEnabled(e.target.checked)}
                />
                Enable daily tunnel refresh
              </label>

              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <label
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: "12px",
                    color: "#aaa59d",
                  }}
                >
                  Daily Time (HH:MM):
                </label>
                <input
                  type="text"
                  value={cronTime}
                  onChange={(e) => setCronTime(e.target.value)}
                  maxLength={5}
                  placeholder="04:00"
                  style={{
                    width: "84px",
                    padding: "8px 10px",
                    border: "1px solid var(--line-dark)",
                    background: "#0a0a0a",
                    color: "var(--paper)",
                    fontFamily: "var(--mono)",
                    textAlign: "center",
                  }}
                />
              </div>
            </div>

            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontFamily: "var(--mono)",
                  fontSize: "12px",
                  marginBottom: "8px",
                }}
              >
                <span>Post-restart wake-up delay before Telegram send</span>
                <span style={{ color: "var(--orange)", fontWeight: 600 }}>
                  {notifyDelay}s
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={120}
                step={1}
                value={notifyDelay}
                onChange={(e) => setNotifyDelay(Number(e.target.value))}
                style={{ width: "100%", accentColor: "var(--orange)" }}
              />
            </div>

            <div>
              <button type="submit" className="button button-orange">
                Save Schedule
              </button>
            </div>
          </form>

          {/* GitHub Profile Auto-Sync Cron */}
          <form
            onSubmit={handleSaveGithubCron}
            style={{
              border: "1px solid var(--line-dark)",
              padding: "20px",
              background: "#121212",
              display: "grid",
              gap: "16px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <span className="section-label" style={{ margin: 0 }}>
                GITHUB PROFILE AUTO-SYNC CRON
              </span>
              {ghMsg && (
                <span
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: "12px",
                    color: "var(--orange)",
                  }}
                >
                  {ghMsg}
                </span>
              )}
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "20px",
                alignItems: "center",
              }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  fontFamily: "var(--mono)",
                  fontSize: "12px",
                }}
              >
                <input
                  type="checkbox"
                  checked={ghSyncEnabled}
                  onChange={(e) => setGhSyncEnabled(e.target.checked)}
                />
                Enable auto-sync
              </label>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <label style={{ fontFamily: "var(--mono)", fontSize: "12px", color: "#aaa59d" }}>
                  Username:
                </label>
                <input
                  type="text"
                  value={ghUsername}
                  onChange={(e) => setGhUsername(e.target.value)}
                  style={{
                    width: "160px",
                    padding: "8px 10px",
                    border: "1px solid var(--line-dark)",
                    background: "#0a0a0a",
                    color: "var(--paper)",
                    fontFamily: "var(--mono)",
                  }}
                />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <label style={{ fontFamily: "var(--mono)", fontSize: "12px", color: "#aaa59d" }}>
                  Fetch every (min):
                </label>
                <input
                  type="number"
                  min={5}
                  max={1440}
                  value={ghIntervalMin}
                  onChange={(e) => setGhIntervalMin(Math.max(5, Number(e.target.value)))}
                  style={{
                    width: "84px",
                    padding: "8px 10px",
                    border: "1px solid var(--line-dark)",
                    background: "#0a0a0a",
                    color: "var(--paper)",
                    fontFamily: "var(--mono)",
                  }}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button type="submit" className="button button-orange">
                  Save GitHub Cron
                </button>
                <button
                  type="button"
                  onClick={handleSyncGithubNow}
                  disabled={ghSyncing}
                  className="button button-paper"
                >
                  {ghSyncing ? "Fetching..." : "Fetch Now ↻"}
                </button>
              </div>
              <span style={{ fontFamily: "var(--mono)", fontSize: "11px", color: "#8c8780" }}>
                Last updated:{" "}
                {ghLastUpdated ? new Date(ghLastUpdated).toLocaleString() : "Not synced yet"}
              </span>
            </div>
          </form>

          {/* Cloudflared Tunnel Logs */}
          <div
            style={{
              border: "1px solid var(--line-dark)",
              padding: "20px",
              background: "#121212",
              display: "grid",
              gap: "12px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <span className="section-label" style={{ margin: 0 }}>
                CLOUDFLARED TUNNEL LOGS
              </span>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={logCount}
                  onChange={(e) =>
                    setLogCount(Math.max(1, Number(e.target.value)))
                  }
                  style={{
                    width: "80px",
                    padding: "8px 10px",
                    border: "1px solid var(--line-dark)",
                    background: "#0a0a0a",
                    color: "var(--paper)",
                    fontFamily: "var(--mono)",
                  }}
                />
                <button
                  type="button"
                  onClick={fetchTunnelLogs}
                  disabled={logLoading}
                  className="button button-paper"
                  style={{ minHeight: "38px" }}
                >
                  {logLoading ? "Fetching..." : "Fetch logs"}
                </button>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    fontFamily: "var(--mono)",
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={liveMode}
                    onChange={(e) => {
                      if (e.target.checked) setShowModal(true);
                      else stopLiveLogs();
                    }}
                  />
                  Live log mode
                </label>
              </div>
            </div>

            {logError && (
              <div
                style={{
                  fontFamily: "var(--mono)",
                  fontSize: "12px",
                  color: "#ffb4a2",
                }}
              >
                {logError}
              </div>
            )}

            <pre
              ref={logBoxRef}
              style={{
                margin: 0,
                height: "240px",
                overflow: "auto",
                padding: "14px",
                background: "#0a0a0a",
                border: "1px solid var(--line-dark)",
                fontFamily: "var(--mono)",
                fontSize: "12px",
                color: "#d3cec5",
                whiteSpace: "pre-wrap",
              }}
            >
              {tunnelLogs.length
                ? tunnelLogs.join("\n")
                : "No logs fetched yet. Click 'Fetch logs' or enable Live log mode."}
            </pre>
          </div>
        </div>
      </section>

      {/* Configured Projects List */}
      <section
        className="section section-paper"
        style={{ paddingTop: "56px", paddingBottom: "64px" }}
      >
        <div className="content-wrap">
          <p className="section-label">CONFIGURED PROJECTS ({projects.length})</p>
          {projects.length === 0 ? (
            <div
              style={{
                padding: "32px 0",
                borderTop: "1px solid var(--line)",
                borderBottom: "1px solid var(--line)",
              }}
            >
              <p style={{ margin: "0 0 16px" }}>No projects configured yet.</p>
              <Link href="/admin/projects/new" className="button button-orange">
                Add First Project →
              </Link>
            </div>
          ) : (
            <div className="project-list">
              {projects.map((p, idx) => (
                <div key={p.slug} className="project-row">
                  <span className="project-index">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <Link
                    href={`/admin/projects/${p.slug}`}
                    className="project-name"
                  >
                    {p.name}
                  </Link>
                  <span className="project-description">
                    {(p.services || [])
                      .map((s) => `${s.route_prefix} → :${s.port}`)
                      .join(", ") || "No services"}
                  </span>
                  <a
                    href={`/p/${p.slug}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="project-live-link"
                  >
                    Live ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDeleteProject(p.slug)}
                    className="chip-btn"
                    style={{ borderColor: "#dc2626", color: "#dc2626" }}
                  >
                    Delete
                  </button>
                  <Link
                    href={`/admin/projects/${p.slug}`}
                    className="project-arrow"
                    aria-label={`Edit ${p.name}`}
                  >
                    →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <LiveLogModal
        open={showModal}
        onCancel={() => setShowModal(false)}
        onContinue={() => {
          setShowModal(false);
          startLiveTunnelLogs();
        }}
      />
    </AdminShell>
  );
}
