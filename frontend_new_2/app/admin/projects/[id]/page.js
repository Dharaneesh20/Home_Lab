"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "../../../../components/AdminShell";
import { ProjectForm } from "../../../../components/ProjectForm";
import { adminApi } from "../../../../lib/adminApi";

export default function EditProjectPage({ params }) {
  const slug = decodeURIComponent(params.id);
  const router = useRouter();
  const [project, setProject] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    adminApi("/projects")
      .then((res) => {
        const found = (res.projects || []).find((p) => p.slug === slug);
        if (!found) setError(`Project '${slug}' not found.`);
        else setProject(found);
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) router.replace("/admin/login");
        else setError(err.message);
      });
  }, [slug, router]);

  return (
    <AdminShell>
      <section className="section section-paper" style={{ paddingTop: "56px" }}>
        <div className="content-wrap">
          <Link href="/admin" className="text-link" style={{ color: "var(--ink)" }}>
            ← Back to Overview
          </Link>
          <p className="section-label" style={{ marginTop: "20px" }}>
            EDIT APPLICATION
          </p>
          <h1
            className="section-title"
            style={{ fontSize: "clamp(38px, 5.5vw, 68px)", marginBottom: "32px" }}
          >
            {project ? project.name : "LOADING"}
            <em>.</em>
          </h1>

          {error ? (
            <p style={{ fontFamily: "var(--mono)", fontSize: "13px", color: "#dc2626" }}>
              {error}
            </p>
          ) : project ? (
            <ProjectForm initial={project} editSlug={project.slug} />
          ) : (
            <p style={{ fontFamily: "var(--mono)", fontSize: "13px" }}>
              Loading project configuration...
            </p>
          )}
        </div>
      </section>
    </AdminShell>
  );
}
