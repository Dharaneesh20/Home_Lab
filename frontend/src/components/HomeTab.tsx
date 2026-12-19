import React, { useRef } from "react";
import { ArrowDown, ArrowUpRight, Cloud, Code2, Globe, Layers3, Search, Server } from "lucide-react";
import type { Project } from "../types";
import "./HomeTab.css";

interface HomeTabProps {
  projects: Project[];
  searchQuery: string;
  tunnelStatus: string;
  onOpenProject: (slug: string) => void;
}

function ProjectCard({ project, onOpen }: { project: Project; onOpen: (slug: string) => void }) {
  const livePath = `/p/${project.slug}/`;

  return (
    <article
      className="catalog-card"
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse") return;
        const bounds = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--spot-x", `${event.clientX - bounds.left}px`);
        event.currentTarget.style.setProperty("--spot-y", `${event.clientY - bounds.top}px`);
      }}
    >
      <div className="catalog-browser">
        <div className="catalog-browser-bar">
          <div className="catalog-browser-dots" aria-hidden="true"><i /><i /><i /></div>
          <span className="truncate">{livePath}</span>
          <Globe size={12} aria-hidden="true" />
        </div>
        <div className="catalog-preview">
          {project.is_live ? (
            <iframe
              src={livePath}
              title={`${project.name} preview`}
              loading="lazy"
              tabIndex={-1}
              sandbox="allow-scripts allow-same-origin"
            />
          ) : (
            <div className="catalog-preview-offline"><Code2 size={26} /> Preview offline</div>
          )}
        </div>
      </div>

      <div className="catalog-card-body">
        <div className="catalog-card-heading">
          <h3>
            <a
              className="catalog-card-link"
              href={`/projects/${project.slug}`}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                event.preventDefault();
                onOpen(project.slug);
              }}
            >
              {project.name}
            </a>
          </h3>
          <span className={`lab-badge ${project.is_live ? "lab-badge-live" : ""}`}>
            <i aria-hidden="true" /> {project.is_live ? "Live" : "Offline"}
          </span>
        </div>
        {project.short_description && <p>{project.short_description}</p>}
        {project.tech_stack.length > 0 && (
          <ul className="catalog-tags" aria-label="Tech stack">
            {project.tech_stack.map((tech) => <li key={tech}>{tech}</li>)}
          </ul>
        )}
        <div className="catalog-card-footer" aria-hidden="true">
          <span>Inspect project</span><ArrowUpRight size={16} />
        </div>
      </div>
    </article>
  );
}

export function HomeTab({ projects, searchQuery, tunnelStatus, onOpenProject }: HomeTabProps) {
  const catalog = useRef<HTMLElement>(null);
  const tunnelOnline = tunnelStatus === "running";
  const tunnelLabel = tunnelOnline
    ? "Tunnel online"
    : tunnelStatus === "starting"
      ? "Tunnel starting"
      : tunnelStatus === "blocked"
        ? "Tunnel awaiting setup"
        : "Tunnel offline";

  return (
    <div className="lab-home">
      <div className="lab-home-container">
        <section className="lab-hero" aria-labelledby="lab-heading">
          <div className="lab-hero-image" aria-hidden="true" />
          <div className="lab-hero-content">
            <div className="lab-hero-label"><Code2 size={15} aria-hidden="true" /> R S Dharaneesh</div>
            <h1 id="lab-heading">Self-hosted<br />developer lab<span>.</span></h1>
            <p>Full-stack apps, APIs, and experiments hosted on my own machine. Try them live and explore how they’re built.</p>
            <button
              type="button"
              className="lab-primary"
              onClick={() => {
                catalog.current?.focus({ preventScroll: true });
                const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                catalog.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
              }}
            >
              Explore projects <ArrowDown size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="lab-hero-footer">
            <span><Server size={14} aria-hidden="true" /> Self-hosted</span>
            <span className="lab-hero-tunnel">
              <Cloud size={15} aria-hidden="true" />
              {tunnelLabel}
              <i className={tunnelOnline ? "lab-online" : ""} aria-hidden="true" />
            </span>
          </div>
        </section>

        <section ref={catalog} tabIndex={-1} className="catalog" aria-labelledby="catalog-heading">
          <header className="catalog-header">
            <h2 id="catalog-heading"><Layers3 size={22} aria-hidden="true" /> Projects</h2>
            <span aria-live="polite">{projects.length} {projects.length === 1 ? "project" : "projects"}</span>
          </header>
          {projects.length > 0 ? (
            <div className="catalog-grid">
              {projects.map((project) => <ProjectCard key={project.slug} project={project} onOpen={onOpenProject} />)}
            </div>
          ) : (
            <div className="catalog-empty">
              <Search size={24} aria-hidden="true" />
              <p>{searchQuery.trim() ? `No projects match “${searchQuery.trim()}”.` : "No projects have been added yet."}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
