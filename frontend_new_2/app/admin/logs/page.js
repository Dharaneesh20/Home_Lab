"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "../../../components/AdminShell";
import { LiveLogModal } from "../../../components/LiveLogModal";
import { adminApi, getAdminWsUrl } from "../../../lib/adminApi";

export default function ServiceLogsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState([]);
  const [slug, setSlug] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [linesCount, setLinesCount] = useState(100);
  const [lines, setLines] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [liveMode, setLiveMode] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const wsRef = useRef(null);
  const boxRef = useRef(null);

  const stopLive = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setLiveMode(false);
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) stopLive();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      stopLive();
    };
  }, [stopLive]);

  useEffect(() => {
    adminApi("/projects")
      .then((res) => {
        const list = res.projects || [];
        setProjects(list);
        if (list.length > 0) {
          setSlug(list[0].slug);
          if (list[0].services?.length > 0) {
            setServiceName(list[0].services[0].name);
          }
        }
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) router.replace("/admin/login");
      });
  }, [router]);

  useEffect(() => {
    if (boxRef.current) {
      boxRef.current.scrollTop = boxRef.current.scrollHeight;
    }
  }, [lines]);

  const selectedProject = projects.find((p) => p.slug === slug);

  const fetchOnce = async () => {
    if (!slug || !serviceName) return;
    setLoading(true);
    setError("");
    try {
      const res = await adminApi(
        `/logs/${encodeURIComponent(slug)}/${encodeURIComponent(serviceName)}?lines=${linesCount}`
      );
      setLines(res.lines || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const startLive = () => {
    if (!slug || !serviceName) return;
    stopLive();
    setError("");
    const ws = new WebSocket(
      getAdminWsUrl(
        `/api/admin/logs/${encodeURIComponent(slug)}/${encodeURIComponent(serviceName)}/ws?lines=${linesCount}`
      )
    );
    wsRef.current = ws;
    setLiveMode(true);

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "snapshot" && Array.isArray(msg.lines)) {
          setLines(msg.lines);
        } else if (msg.type === "line" && typeof msg.line === "string") {
          setLines((prev) => [...prev.slice(-1000), msg.line]);
        } else if (msg.type === "error") {
          setError(msg.detail || "Stream error");
        }
      } catch {
        // ignore
      }
    };
    ws.onerror = () => {
      setError("WebSocket log stream disconnected");
      setLiveMode(false);
    };
    ws.onclose = () => {
      setLiveMode(false);
      wsRef.current = null;
    };
  };

  return (
    <AdminShell>
      <section className="section section-paper" style={{ paddingTop: "56px" }}>
        <div className="content-wrap">
          <Link href="/admin" className="text-link" style={{ color: "var(--ink)" }}>
            ← Back to Overview
          </Link>
          <p className="section-label" style={{ marginTop: "20px" }}>
            ON-DEMAND TELEMETRY
          </p>
          <h1
            className="section-title"
            style={{ fontSize: "clamp(38px, 5.5vw, 68px)", marginBottom: "32px" }}
          >
            SERVICE <em>LOGS</em>.
          </h1>

          <div
            className="filter-row"
            style={{
              padding: "16px",
              border: "1px solid var(--line)",
              background: "#fff",
            }}
          >
            <select
              className="filter-select"
              value={slug}
              onChange={(e) => {
                stopLive();
                const nextSlug = e.target.value;
                setSlug(nextSlug);
                const proj = projects.find((p) => p.slug === nextSlug);
                setServiceName(proj?.services?.[0]?.name || "");
                setLines([]);
              }}
            >
              {projects.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              className="filter-select"
              value={serviceName}
              onChange={(e) => {
                stopLive();
                setServiceName(e.target.value);
                setLines([]);
              }}
            >
              {(selectedProject?.services || []).map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} ({s.log_source?.type || "file"})
                </option>
              ))}
            </select>

            <input
              type="number"
              className="filter-input"
              style={{ width: "100px" }}
              min={1}
              max={5000}
              value={linesCount}
              onChange={(e) => setLinesCount(Math.max(1, Number(e.target.value)))}
            />

            <button
              type="button"
              onClick={fetchOnce}
              disabled={loading || !slug || !serviceName}
              className="button button-orange"
              style={{ minHeight: "44px" }}
            >
              {loading ? "Fetching..." : "Fetch logs"}
            </button>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontFamily: "var(--mono)",
                fontSize: "12px",
                marginLeft: "auto",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={liveMode}
                onChange={(e) => {
                  if (e.target.checked) setShowModal(true);
                  else stopLive();
                }}
              />
              Live log mode
            </label>
          </div>

          {error && (
            <div
              style={{
                marginBottom: "14px",
                padding: "10px 14px",
                background: "#fee2e2",
                color: "#991b1b",
                fontFamily: "var(--mono)",
                fontSize: "12px",
              }}
            >
              {error}
            </div>
          )}

          <pre
            ref={boxRef}
            style={{
              margin: 0,
              height: "440px",
              overflow: "auto",
              padding: "18px",
              background: "var(--ink)",
              color: "var(--paper)",
              fontFamily: "var(--mono)",
              fontSize: "12px",
              whiteSpace: "pre-wrap",
            }}
          >
            {lines.length
              ? lines.join("\n")
              : "No logs fetched yet. Click 'Fetch logs' or enable Live log mode."}
          </pre>
        </div>
      </section>

      <LiveLogModal
        open={showModal}
        onCancel={() => setShowModal(false)}
        onContinue={() => {
          setShowModal(false);
          startLive();
        }}
      />
    </AdminShell>
  );
}
