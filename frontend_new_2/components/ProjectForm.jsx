"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adminApi } from "../lib/adminApi";

const EMPTY_SERVICE = {
  name: "web",
  port: 3000,
  route_prefix: "/",
  strip_prefix: true,
  log_source: { type: "file", target: "" },
};

export function ProjectForm({ initial = null, editSlug = null }) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name || "");
  const [slug, setSlug] = useState(initial?.slug || "");
  const [shortDescription, setShortDescription] = useState(
    initial?.short_description || ""
  );
  const [problemStatement, setProblemStatement] = useState(
    initial?.problem_statement || ""
  );
  const [about, setAbout] = useState(initial?.about || "");
  const [techInput, setTechInput] = useState(
    Array.isArray(initial?.tech_stack) ? initial.tech_stack.join(", ") : ""
  );
  const [repoUrl, setRepoUrl] = useState(initial?.repo_url || "");
  const [services, setServices] = useState(
    initial?.services?.length ? initial.services : [{ ...EMPTY_SERVICE }]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const fieldStyle = {
    width: "100%",
    padding: "12px 14px",
    border: "1px solid var(--line)",
    background: "#fff",
    color: "var(--ink)",
    fontFamily: "var(--body)",
    fontSize: "15px",
  };

  const labelStyle = {
    display: "block",
    fontFamily: "var(--mono)",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: ".1em",
    color: "var(--muted)",
    marginBottom: "6px",
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      name,
      slug,
      short_description: shortDescription,
      problem_statement: problemStatement,
      about,
      tech_stack: techInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      repo_url: repoUrl,
      services: services.map((s) => ({
        name: s.name,
        port: Number(s.port),
        route_prefix: s.route_prefix || "/",
        strip_prefix: Boolean(s.strip_prefix),
        log_source: {
          type: s.log_source?.type || "file",
          target: s.log_source?.target || "",
        },
      })),
    };

    try {
      const res = await adminApi(
        editSlug ? `/projects/${encodeURIComponent(editSlug)}` : "/projects",
        {
          method: editSlug ? "PUT" : "POST",
          body: JSON.stringify(payload),
        }
      );
      setNotice("Project saved.");
      if (!editSlug && res.slug) {
        router.push(`/admin/projects/${encodeURIComponent(res.slug)}`);
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) router.push("/admin/login");
      else setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editSlug || !confirm(`Delete '${editSlug}'?`)) return;
    try {
      await adminApi(`/projects/${encodeURIComponent(editSlug)}`, {
        method: "DELETE",
      });
      router.push("/admin");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: "grid", gap: "20px", maxWidth: "880px" }}
    >
      {error && (
        <div
          style={{
            padding: "12px 16px",
            background: "#fee2e2",
            color: "#991b1b",
            border: "1px solid #ef4444",
            fontFamily: "var(--mono)",
            fontSize: "13px",
          }}
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          style={{
            padding: "12px 16px",
            background: "#dcfce7",
            color: "#166534",
            border: "1px solid #22c55e",
            fontFamily: "var(--mono)",
            fontSize: "13px",
          }}
        >
          {notice}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "16px",
        }}
      >
        <div>
          <label style={labelStyle}>Project Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={fieldStyle}
            placeholder="Kratos"
          />
        </div>
        <div>
          <label style={labelStyle}>Slug (/p/&lt;slug&gt;/)</label>
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            style={fieldStyle}
            placeholder="kratos"
          />
        </div>
      </div>

      <div>
        <label style={labelStyle}>Short Description</label>
        <input
          type="text"
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
          style={fieldStyle}
          placeholder="One-line summary shown in the catalog"
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "16px",
        }}
      >
        <div>
          <label style={labelStyle}>Tech Stack (comma-separated)</label>
          <input
            type="text"
            value={techInput}
            onChange={(e) => setTechInput(e.target.value)}
            style={fieldStyle}
            placeholder="Next.js, FastAPI, MongoDB"
          />
        </div>
        <div>
          <label style={labelStyle}>GitHub Repository URL</label>
          <input
            type="url"
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            style={fieldStyle}
            placeholder="https://github.com/Dharaneesh20/repo"
          />
        </div>
      </div>

      <div>
        <label style={labelStyle}>Problem Statement</label>
        <textarea
          rows={3}
          value={problemStatement}
          onChange={(e) => setProblemStatement(e.target.value)}
          style={fieldStyle}
        />
      </div>

      <div>
        <label style={labelStyle}>About (Markdown)</label>
        <textarea
          rows={6}
          value={about}
          onChange={(e) => setAbout(e.target.value)}
          style={{ ...fieldStyle, fontFamily: "var(--mono)", fontSize: "13px" }}
        />
      </div>

      {/* Services */}
      <div style={{ display: "grid", gap: "12px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={labelStyle}>Local Services</span>
          <button
            type="button"
            className="chip-btn"
            onClick={() =>
              setServices((prev) => [...prev, { ...EMPTY_SERVICE }])
            }
          >
            + Add Service
          </button>
        </div>

        {services.map((svc, idx) => (
          <div
            key={idx}
            style={{
              padding: "16px",
              border: "1px solid var(--line)",
              background: "#fff",
              display: "grid",
              gap: "12px",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "10px",
              }}
            >
              <div>
                <label style={labelStyle}>Service Name</label>
                <input
                  type="text"
                  required
                  value={svc.name}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = { ...svc, name: e.target.value };
                    setServices(next);
                  }}
                  style={fieldStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Port</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={65535}
                  value={svc.port}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = { ...svc, port: Number(e.target.value) };
                    setServices(next);
                  }}
                  style={fieldStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Route Prefix</label>
                <input
                  type="text"
                  required
                  value={svc.route_prefix}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = { ...svc, route_prefix: e.target.value };
                    setServices(next);
                  }}
                  style={fieldStyle}
                />
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                gap: "10px",
                alignItems: "end",
              }}
            >
              <div>
                <label style={labelStyle}>Log Source Type</label>
                <select
                  value={svc.log_source?.type || "file"}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = {
                      ...svc,
                      log_source: {
                        type: e.target.value,
                        target: svc.log_source?.target || "",
                      },
                    };
                    setServices(next);
                  }}
                  style={fieldStyle}
                >
                  <option value="file">Log File</option>
                  <option value="docker">Docker Container</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Log Target (Path or Container)</label>
                <input
                  type="text"
                  value={svc.log_source?.target || ""}
                  onChange={(e) => {
                    const next = [...services];
                    next[idx] = {
                      ...svc,
                      log_source: {
                        type: svc.log_source?.type || "file",
                        target: e.target.value,
                      },
                    };
                    setServices(next);
                  }}
                  style={fieldStyle}
                  placeholder="/var/log/app.log or container-name"
                />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", paddingBottom: "8px" }}>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontFamily: "var(--mono)",
                    fontSize: "11px",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={svc.strip_prefix}
                    onChange={(e) => {
                      const next = [...services];
                      next[idx] = { ...svc, strip_prefix: e.target.checked };
                      setServices(next);
                    }}
                  />
                  Strip Prefix
                </label>
                {services.length > 1 && (
                  <button
                    type="button"
                    className="chip-btn"
                    style={{ borderColor: "#dc2626", color: "#dc2626" }}
                    onClick={() =>
                      setServices((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", paddingTop: "8px" }}>
        <button type="submit" className="button button-orange" disabled={saving}>
          <span>{saving ? "Saving..." : "Save Project"}</span>
          <span>→</span>
        </button>
        <Link href="/admin" className="button button-dark">
          Cancel
        </Link>
        {editSlug && (
          <button
            type="button"
            onClick={handleDelete}
            className="chip-btn"
            style={{
              minHeight: "50px",
              padding: "0 20px",
              borderColor: "#dc2626",
              color: "#dc2626",
            }}
          >
            Delete Project
          </button>
        )}
      </div>
    </form>
  );
}
