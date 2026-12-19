import React, { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Circle, ExternalLink, GitBranch, Github, Loader2, Users } from "lucide-react";
import { api } from "../api";
import type { GitHubData, Project } from "../types";
import { CommitGraph } from "./CommitGraph";

interface ProjectTabProps {
  slug: string;
}

export const ProjectTab: React.FC<ProjectTabProps> = ({ slug }) => {
  const [project, setProject] = useState<Project | null>(null);
  const [github, setGithub] = useState<GitHubData | null>(null);
  const [loadingProject, setLoadingProject] = useState(true);
  const [loadingGithub, setLoadingGithub] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingProject(true);
    setError(null);

    api
      .getProject(slug)
      .then((data) => {
        if (!active) return;
        setProject(data);
        setLoadingProject(false);
        if (data.repo_url) {
          setLoadingGithub(true);
          api
            .getProjectGitHub(slug)
            .then((gh) => {
              if (active) setGithub(gh);
            })
            .catch(() => {
              if (active) setGithub(null);
            })
            .finally(() => {
              if (active) setLoadingGithub(false);
            });
        } else {
          setGithub(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load project");
        setLoadingProject(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loadingProject) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-[#aea1bf] gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading {slug}...
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="p-8 text-sm text-[#f48771]">
        {error || "Project not found"}
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 pb-24 lg:pb-8 max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-8 border border-[#483759] rounded-2xl project-header">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl sm:text-5xl font-bold text-[#f8f6ff] tracking-tight [font-family:var(--lab-display)] break-words">{project.name}</h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-medium ${
                project.is_live
                  ? "bg-[#4ec9b0]/15 text-[#4ec9b0] border border-[#4ec9b0]/30"
                  : "bg-[#362c46]/50 text-[#aea1bf] border border-[#362c46]"
              }`}
            >
              <Circle
                className={`w-2 h-2 fill-current ${
                  project.is_live ? "text-[#4ec9b0]" : "text-[#aea1bf]"
                }`}
              />
              {project.is_live ? "Live" : "Offline"}
            </span>
          </div>
          {project.short_description && (
            <p className="mt-2 text-sm text-[#dcc7fa]">{project.short_description}</p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {project.repo_url && (
            <a
              href={project.repo_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-[#171421] hover:bg-[#362c46] border border-[#362c46] text-[#d7cee3] rounded-lg transition-colors"
            >
              <Github className="w-4 h-4" />
              GitHub
            </a>
          )}
          <a
            href={`/p/${project.slug}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#decaff] hover:bg-[#ede0ff] text-[#211236] rounded-lg transition-colors"
          >
            Test Live
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Problem Statement & Tech Stack */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 bg-[#171421] border border-[#362c46] rounded-xl p-4">
          <h2 className="text-xs uppercase tracking-wider text-[#aea1bf] mb-2">
            Problem Statement
          </h2>
          <p className="text-sm text-[#d7cee3] leading-relaxed whitespace-pre-wrap">
            {project.problem_statement || "No problem statement provided."}
          </p>
        </div>

        <div className="bg-[#171421] border border-[#362c46] rounded-xl p-4">
          <h2 className="text-xs uppercase tracking-wider text-[#aea1bf] mb-3">
            Tech Stack
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {project.tech_stack.length > 0 ? (
              project.tech_stack.map((tech) => (
                <span
                  key={tech}
                  className="px-2 py-1 text-xs bg-[#100e19] border border-[#362c46] text-[#dcc7fa] rounded"
                >
                  {tech}
                </span>
              ))
            ) : (
              <span className="text-xs text-[#aea1bf]">None specified</span>
            )}
          </div>
        </div>
      </div>

      {/* About (Markdown) */}
      <div className="bg-[#171421] border border-[#362c46] rounded-xl p-5">
        <h2 className="text-xs uppercase tracking-wider text-[#aea1bf] mb-3">
          About
        </h2>
        <div className="project-markdown">
          <ReactMarkdown>{project.about || "_No README content provided._"}</ReactMarkdown>
        </div>
      </div>

      {/* GitHub Commit Tree & Contributors */}
      {project.repo_url && (
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#4ec9b0]" />
                Commit Tree
              </h2>
              {github?.stale && (
                <span className="text-[11px] text-[#dcdcaa]">
                  Showing cached data (GitHub rate-limited)
                </span>
              )}
            </div>

            {loadingGithub ? (
              <div className="border border-[#362c46] bg-[#171421] rounded p-6 flex items-center gap-2 text-xs text-[#aea1bf]">
                <Loader2 className="w-4 h-4 animate-spin" /> Fetching GitHub commit graph...
              </div>
            ) : github?.error && github.commits.length === 0 ? (
              <div className="border border-[#362c46] bg-[#171421] rounded p-4 text-xs text-[#f48771]">
                {github.error}
              </div>
            ) : (
              <CommitGraph commits={github?.commits || []} />
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-[#569cd6]" />
              Contributors
            </h2>
            {loadingGithub ? (
              <div className="text-xs text-[#aea1bf]">Loading contributors...</div>
            ) : (github?.contributors || []).length === 0 ? (
              <div className="text-xs text-[#aea1bf] italic">No contributor data available.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {github!.contributors.map((c) => (
                  <a
                    key={c.login}
                    href={c.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 bg-[#171421] border border-[#362c46] hover:border-[#7651ae] rounded transition-colors"
                  >
                    <img
                      src={c.avatar_url}
                      alt={c.login}
                      className="w-8 h-8 rounded-full border border-[#362c46]"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{c.login}</div>
                      <div className="text-[11px] text-[#aea1bf]">
                        {c.contributions} commit{c.contributions === 1 ? "" : "s"}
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
  );
};
