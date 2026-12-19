import React, { useState } from "react";
import { ChevronDown, ChevronRight, FileCode2, FileText, FolderOpen, X } from "lucide-react";
import type { Project } from "../types";

interface SidebarProps {
  projects: Project[];
  activeTab: string;
  onSelectHome: () => void;
  onSelectProject: (slug: string) => void;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  projects,
  activeTab,
  onSelectHome,
  onSelectProject,
  desktopOpen,
  mobileOpen,
  onCloseMobile,
}) => {
  const [folderOpen, setFolderOpen] = useState(true);

  const content = (
    <div className="w-52 h-full bg-[#13111c] border-r border-[#292438] flex flex-col select-none">
      <div className="h-11 px-4 flex items-center justify-between text-[11px] uppercase tracking-wider text-[#bcb0cb] border-b border-[#292438]">
        <span>Explorer</span>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1 text-[#858585] hover:text-white"
          aria-label="Close Explorer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3">
        <button
          onClick={() => setFolderOpen((o) => !o)}
          aria-expanded={folderOpen}
          className="w-full px-2 py-2 flex items-center gap-1.5 rounded-md text-[10px] font-semibold text-[#beb1ce] hover:bg-[#231c30]"
        >
          {folderOpen ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
          <FolderOpen className="w-3.5 h-3.5 text-[#bda5ee] shrink-0" />
          <span className="truncate">DHARANEESH20-LAB</span>
        </button>

        {folderOpen && (
          <div className="mt-1 space-y-1">
            <button
              onClick={() => {
                onSelectHome();
                onCloseMobile();
              }}
              className={`w-full pl-5 pr-2 py-2 rounded-md flex items-center gap-2 text-xs text-left transition-colors ${
                activeTab === "home"
                  ? "bg-[#2b2040] text-[#f4e9ff]"
                  : "text-[#c2b8ce] hover:bg-[#211b2d]"
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-[#bca5eb] shrink-0" />
              <span className="truncate">home</span>
            </button>

            {projects.map((p) => (
              <button
                key={p.slug}
                onClick={() => {
                  onSelectProject(p.slug);
                  onCloseMobile();
                }}
                className={`w-full pl-5 pr-2 py-2 rounded-md flex items-center justify-between gap-2 text-xs text-left transition-colors ${
                  activeTab === p.slug
                    ? "bg-[#2b2040] text-[#f4e9ff]"
                    : "text-[#c2b8ce] hover:bg-[#211b2d]"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <FileCode2 className="w-3.5 h-3.5 text-[#bca5eb] shrink-0" />
                  <span className="truncate">{p.slug}</span>
                </span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    p.is_live ? "bg-[#88dfb1]" : "bg-[#6c6c6c]"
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
      {/* Desktop & laptop sidebar */}
      {desktopOpen && <div className="hidden lg:block h-full shrink-0">{content}</div>}

      {/* Mobile & vertical tablet drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[45] lg:hidden flex">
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
