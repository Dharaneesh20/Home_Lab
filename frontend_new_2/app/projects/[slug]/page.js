"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { CommitGraph } from "../../../components/CommitGraph";
import { SiteHeader } from "../../../components/SiteHeader";
import { publicApi } from "../../../lib/api";

export default function ProjectDetailPage({ params }) {
  const { slug } = params;
  const [project, setProject] = useState(null);
  const [github, setGithub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingGithub, setLoadingGithub] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    publicApi(`/projects/${encodeURIComponent(slug)}`, abort.signal)
      .then((data) => {
        setProject(data);
        setError("");
        if (data.repo_url) {
          setLoadingGithub(true);
          publicApi(`/projects/${encodeURIComponent(slug)}/github`, abort.signal)
            .then(setGithub)
            .catch(() => {})
            .finally(() => setLoadingGithub(false));
        }
      })
      .catch((err) => {
        if (!abort.signal.aborted) setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => abort.abort();
  }, [slug]);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main
          className="section section-dark"
          style={{ minHeight: "100dvh", paddingTop: "110px" }}
        >
          <div className="content-wrap">
            <Link href="/#projects" className="text-link">
              ← Back to Projects
            </Link>
            <h1 className="section-title" style={{ marginTop: "24px" }}>
              LOADING<em>...</em>
            </h1>
          </div>
        </main>
      </>
    );
  }

  if (error || !project) {
    return (
      <>
        <SiteHeader />
        <main
          className="section section-dark"
          style={{ minHeight: "100dvh", paddingTop: "110px" }}
        >
          <div className="content-wrap">
            <Link href="/#projects" className="text-link">
              ← Back to Projects
            </Link>
            <h1 className="section-title" style={{ marginTop: "24px" }}>
              NOT FOUND<em>.</em>
            </h1>
            <p className="section-intro">
              {error || "This project could not be found."}
            </p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />

      {/* Dark Header Section */}
      <section
        className="section section-dark"
        style={{ paddingTop: "112px", paddingBottom: "64px" }}
      >
        <div className="content-wrap">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              marginBottom: "24px",
            }}
          >
            <Link href="/#projects" className="text-link">
              ← Back to Projects
            </Link>
            <span
              className={`status-badge ${
                project.is_live ? "online" : "offline"
              }`}
            >
              {project.is_live ? "Live" : "Offline"}
            </span>
          </div>

          <h1 className="section-title">{project.name}</h1>
          {project.short_description && (
            <p
              className="section-intro"
              style={{ marginTop: "20px", maxWidth: "680px" }}
            >
              {project.short_description}
            </p>
          )}

          <div
            style={{
              display: "flex",
              gap: "14px",
              flexWrap: "wrap",
              marginTop: "32px",
            }}
          >
            <a
              href={`/p/${project.slug}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-orange"
            >
              <span>Test Live</span>
              <span>↗</span>
            </a>
            {project.repo_url && (
              <a
                href={project.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-paper"
              >
                <span>GitHub Repo</span>
                <span>↗</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Paper Details Section */}
      <section className="section section-paper" style={{ paddingTop: "64px" }}>
        <div className="content-wrap">
          {/* Website Preview Box */}
          <div
            style={{
              border: "1px solid var(--line)",
              background: "#fff",
              marginBottom: "40px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "8px 14px",
                background: "var(--ink)",
                color: "var(--paper)",
                fontFamily: "var(--mono)",
                fontSize: "11px",
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>LIVE PREVIEW</span>
              <span>/p/{project.slug}/</span>
            </div>
            <div style={{ height: "260px", position: "relative", overflow: "hidden" }}>
              {project.is_live ? (
                <iframe
                  src={`/p/${project.slug}/`}
                  title={`${project.name} live preview`}
                  loading="lazy"
                  sandbox="allow-scripts allow-same-origin"
                  style={{
                    width: "200%",
                    height: "200%",
                    transform: "scale(0.5)",
                    transformOrigin: "top left",
                    border: 0,
                    background: "#fff",
                  }}
                />
              ) : (
                <div
                  style={{
                    height: "100%",
                    display: "grid",
                    placeItems: "center",
                    fontFamily: "var(--mono)",
                    fontSize: "13px",
                    color: "var(--muted)",
                  }}
                >
                  Service is currently offline. Start local port(s) to preview.
                </div>
              )}
            </div>
          </div>

          <div className="detail-grid">
            {/* Left: Problem Statement & Markdown About */}
            <div style={{ display: "grid", gap: "36px", alignContent: "start" }}>
              <div>
                <p className="section-label">PROBLEM STATEMENT</p>
                <p style={{ margin: 0, fontSize: "16px", lineHeight: 1.65 }}>
                  {project.problem_statement || "No problem statement provided."}
                </p>
              </div>

              <div>
                <p className="section-label">ABOUT THE PROJECT</p>
                <div className="prose-body" style={{ color: "var(--ink)" }}>
                  <ReactMarkdown>
                    {project.about || "_No Markdown documentation provided._"}
                  </ReactMarkdown>
                </div>
              </div>
            </div>

            {/* Right: Tech Stack & Services */}
            <div style={{ display: "grid", gap: "28px", alignContent: "start" }}>
              <div>
                <p className="section-label">TECH STACK</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {(project.tech_stack || []).length > 0 ? (
                    project.tech_stack.map((tech) => (
                      <span key={tech} className="project-kind">
                        {tech}
                      </span>
                    ))
                  ) : (
                    <span style={{ color: "var(--muted)", fontSize: "13px" }}>
                      None specified
                    </span>
                  )}
                </div>
              </div>

              <div>
                <p className="section-label">REGISTERED SERVICES</p>
                {(project.services || []).map((svc) => (
                  <dl key={svc.name} style={{ margin: 0 }}>
                    <div className="kv-row">
                      <dt>{svc.name}</dt>
                      <dd>
                        127.0.0.1:{svc.port} ({svc.route_prefix}) ·{" "}
                        <span
                          style={{
                            color: svc.is_live ? "#15803d" : "#dc2626",
                          }}
                        >
                          {svc.is_live ? "LIVE" : "OFFLINE"}
                        </span>
                      </dd>
                    </div>
                  </dl>
                ))}
              </div>
            </div>
          </div>

          {/* GitHub Commit Tree & Contributors */}
          {project.repo_url && (
            <div style={{ marginTop: "64px", display: "grid", gap: "40px" }}>
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "12px",
                  }}
                >
                  <p className="section-label" style={{ marginBottom: "14px" }}>
                    GITHUB COMMIT TREE
                  </p>
                  {github?.stale && (
                    <span
                      style={{
                        fontFamily: "var(--mono)",
                        fontSize: "11px",
                        color: "var(--orange)",
                      }}
                    >
                      Serving cached data (GitHub rate-limited)
                    </span>
                  )}
                </div>

                {loadingGithub ? (
                  <p style={{ fontFamily: "var(--mono)", fontSize: "12px" }}>
                    Fetching commit graph...
                  </p>
                ) : (
                  <CommitGraph commits={github?.commits || []} />
                )}
              </div>

              <div>
                <p className="section-label">CONTRIBUTORS</p>
                {loadingGithub ? (
                  <p style={{ fontFamily: "var(--mono)", fontSize: "12px" }}>
                    Loading contributors...
                  </p>
                ) : (github?.contributors || []).length === 0 ? (
                  <p style={{ fontFamily: "var(--mono)", fontSize: "12px", color: "var(--muted)" }}>
                    No contributor data available.
                  </p>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    {github.contributors.map((c) => (
                      <a
                        key={c.login}
                        href={c.html_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          padding: "12px",
                          border: "1px solid var(--line)",
                          background: "#fff",
                        }}
                      >
                        <img
                          src={c.avatar_url}
                          alt={c.login}
                          style={{
                            width: "36px",
                            height: "36px",
                            borderRadius: "50%",
                            border: "1px solid var(--line)",
                          }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "14px" }}>
                            {c.login}
                          </div>
                          <div
                            style={{
                              fontFamily: "var(--mono)",
                              fontSize: "11px",
                              color: "var(--muted)",
                            }}
                          >
                            {c.contributions} commit
                            {c.contributions === 1 ? "" : "s"}
                          </div>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
