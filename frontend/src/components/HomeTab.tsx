import React from "react";
import { ArrowUpRight, Circle } from "lucide-react";
import type { Project } from "../types";

interface HomeTabProps {
  asciiHome: string;
  projects: Project[];
  searchQuery: string;
  onOpenProject: (slug: string) => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  asciiHome,
  projects,
  searchQuery,
  onOpenProject,
}) => {
  return (
    <div className="h-full overflow-y-auto p-5 sm:p-8 max-w-6xl mx-auto">
      {asciiHome && (
        <div className="mb-6 overflow-x-auto bg-[#252526] border border-[#3c3c3c] rounded p-4">
          <pre className="text-[10px] sm:text-xs leading-tight text-[#4ec9b0] whitespace-pre font-mono">
            {asciiHome}
          </pre>
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          This is Dharaneesh20&apos;s Self Hosting
        </h1>
        <p className="mt-1.5 text-sm text-[#9cdcfe]">
          Below are the projects that are live and ready to test
        </p>
      </div>

      {projects.length === 0 ? (
        <div className="border border-[#3c3c3c] bg-[#252526] rounded p-8 text-center text-sm text-[#858585]">
          {searchQuery
            ? `No projects match "${searchQuery}".`
            : "No projects have been added yet. Visit /admin to add projects."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <div
              key={project.slug}
              onClick={() => onOpenProject(project.slug)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenProject(project.slug);
                }
              }}
              className="group bg-[#252526] border border-[#3c3c3c] hover:border-[#007acc] rounded p-4 cursor-pointer transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h2 className="text-base font-semibold text-white group-hover:text-[#4fc1ff] transition-colors truncate">
                    {project.name}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${
                      project.is_live
                        ? "bg-[#4ec9b0]/15 text-[#4ec9b0] border border-[#4ec9b0]/30"
                        : "bg-[#3c3c3c]/50 text-[#858585] border border-[#3c3c3c]"
                    }`}
                  >
                    <Circle
                      className={`w-2 h-2 fill-current ${
                        project.is_live ? "text-[#4ec9b0]" : "text-[#858585]"
                      }`}
                    />
                    {project.is_live ? "Live" : "Offline"}
                  </span>
                </div>

                <p className="text-xs text-[#cccccc]/90 leading-relaxed mb-4 line-clamp-3">
                  {project.short_description || "No description provided."}
                </p>
              </div>

              <div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {project.tech_stack.map((tech) => (
                    <span
                      key={tech}
                      className="px-2 py-0.5 text-[11px] bg-[#1e1e1e] border border-[#3c3c3c] text-[#9cdcfe] rounded"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#858585] pt-2 border-t border-[#3c3c3c]/60">
                  <span>/p/{project.slug}/</span>
                  <span className="inline-flex items-center gap-1 text-[#007acc] group-hover:text-[#4fc1ff]">
                    Inspect <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
