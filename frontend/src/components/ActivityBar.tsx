import React from "react";
import { Files, Search, Settings } from "lucide-react";

interface ActivityBarProps {
  activeView: "explorer" | "admin";
  sidebarOpen: boolean;
  onSelectExplorer: () => void;
  onFocusSearch: () => void;
  onSelectAdmin: () => void;
}

export const ActivityBar: React.FC<ActivityBarProps> = ({
  activeView,
  sidebarOpen,
  onSelectExplorer,
  onFocusSearch,
  onSelectAdmin,
}) => {
  return (
    <aside className="w-12 bg-[#333333] border-r border-[#3c3c3c] flex flex-col items-center justify-between py-2 shrink-0 select-none">
      <div className="flex flex-col items-center gap-1 w-full">
        <button
          onClick={onSelectExplorer}
          title="Explorer"
          className={`w-full h-11 flex items-center justify-center relative hover:text-white transition-colors ${
            activeView === "explorer" && sidebarOpen
              ? "text-white before:content-[''] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-0.5 before:bg-white"
              : "text-[#858585]"
          }`}
        >
          <Files className="w-5 h-5" />
        </button>
        <button
          onClick={onFocusSearch}
          title="Search Projects"
          className="w-full h-11 flex items-center justify-center text-[#858585] hover:text-white transition-colors"
        >
          <Search className="w-5 h-5" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-1 w-full">
        <button
          onClick={onSelectAdmin}
          title="Admin Panel (/admin)"
          className={`w-full h-11 flex items-center justify-center relative hover:text-white transition-colors ${
            activeView === "admin"
              ? "text-white before:content-[''] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-0.5 before:bg-white"
              : "text-[#858585]"
          }`}
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>
    </aside>
  );
};
