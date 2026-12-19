"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "../../../../components/AdminShell";
import { ProjectForm } from "../../../../components/ProjectForm";
import { adminApi } from "../../../../lib/adminApi";

export default function NewProjectPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    adminApi("/auth/me")
      .then((me) => {
        if (me.must_change_password) router.replace("/admin/login");
        else setReady(true);
      })
      .catch(() => router.replace("/admin/login"));
  }, [router]);

  return (
    <AdminShell>
      <section className="section section-paper" style={{ paddingTop: "56px" }}>
        <div className="content-wrap">
          <Link href="/admin" className="text-link" style={{ color: "var(--ink)" }}>
            ← Back to Overview
          </Link>
          <p className="section-label" style={{ marginTop: "20px" }}>
            REGISTER APPLICATION
          </p>
          <h1
            className="section-title"
            style={{ fontSize: "clamp(38px, 5.5vw, 68px)", marginBottom: "32px" }}
          >
            NEW <em>PROJECT</em>.
          </h1>
          {ready ? (
            <ProjectForm />
          ) : (
            <p style={{ fontFamily: "var(--mono)", fontSize: "13px" }}>
              Verifying session...
            </p>
          )}
        </div>
      </section>
    </AdminShell>
  );
}
