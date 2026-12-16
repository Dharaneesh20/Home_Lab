import React, { useState } from "react";
import { ChevronDown, ChevronRight, FileCode2, FileText, FolderOpen, X } from "lucide-react";
import type { Project } from "../types";

interface SidebarProps {
  projects: Project[];
  activeTab: string;
  onSelectHome: () => void;
  onSelectProject: (slug: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  projects,
  activeTab,
  onSelectHome,
  onSelectProject,
  mobileOpen,
  onCloseMobile,
}) => {
  const [folderOpen, setFolderOpen] = useState(true);

  const content = (
    <div className="w-60 h-full bg-[#252526] border-r border-[#3c3c3c] flex flex-col select-none">
      <div className="h-9 px-3 flex items-center justify-between text-[11px] uppercase tracking-wider text-[#bbbbbb] border-b border-[#3c3c3c]/60">
        <span>Explorer</span>
        <button
          onClick={onCloseMobile}
          className="md:hidden p-1 text-[#858585] hover:text-white"
          aria-label="Close Explorer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        <button
          onClick={() => setFolderOpen((o) => !o)}
          className="w-full px-2 py-1 flex items-center gap-1 text-xs font-semibold text-[#cccccc] hover:bg-[#2a2d2e]"
        >
          {folderOpen ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
          <FolderOpen className="w-3.5 h-3.5 text-[#dcb67a] shrink-0" />
          <span className="truncate">DHARANEESH20-LAB</span>
        </button>

        {folderOpen && (
          <div className="mt-0.5">
            <button
              onClick={() => {
                onSelectHome();
                onCloseMobile();
              }}
              className={`w-full pl-6 pr-3 py-1 flex items-center gap-2 text-xs text-left transition-colors ${
                activeTab === "home"
                  ? "bg-[#094771] text-white"
                  : "text-[#cccccc] hover:bg-[#2a2d2e]"
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-[#519aba] shrink-0" />
              <span className="truncate">home</span>
            </button>

            {projects.map((p) => (
              <button
                key={p.slug}
                onClick={() => {
                  onSelectProject(p.slug);
                  onCloseMobile();
                }}
                className={`w-full pl-6 pr-3 py-1 flex items-center justify-between gap-2 text-xs text-left transition-colors ${
                  activeTab === p.slug
                    ? "bg-[#094771] text-white"
                    : "text-[#cccccc] hover:bg-[#2a2d2e]"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FileCode2 className="w-3.5 h-3.5 text-[#e37933] shrink-0" />
                  <span className="truncate">{p.slug}</span>
                </span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    p.is_live ? "bg-[#4ec9b0]" : "bg-[#6c6c6c]"
                  }`}
                  title={p.is_live ? "Live" : "Offline"}
                />
              </button>
            ))}

            {projects.length === 0 && (
              <div className="pl-7 pr-3 py-2 text-[11px] text-[#858585] italic">
                No matching projects
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden md:block h-full shrink-0">{content}</div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div className="relative z-10 h-full">{content}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
};
