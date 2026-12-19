import React from "react";
import { Files, Search } from "lucide-react";

interface ActivityBarProps {
  activeView: "explorer" | "admin";
  sidebarOpen: boolean;
  onSelectExplorer: () => void;
  onFocusSearch: () => void;
}

export const ActivityBar: React.FC<ActivityBarProps> = ({
  activeView,
  sidebarOpen,
  onSelectExplorer,
  onFocusSearch,
}) => {
  return (
    <aside className="hidden lg:flex w-12 bg-[#100e18] border-r border-[#292438] flex-col items-center justify-between py-2 shrink-0 select-none">
      <div className="flex flex-col items-center gap-1 w-full">
        <button
          onClick={onSelectExplorer}
          title="Explorer"
          className={`w-full h-11 flex items-center justify-center relative hover:text-white transition-colors ${
            activeView === "explorer" && sidebarOpen
              ? "text-[#e2ceff] bg-[#20182d] before:content-[''] before:absolute before:left-0 before:top-0 before:bottom-0 before:w-0.5 before:bg-[#c5a3ff]"
              : "text-[#a99dbb]"
          }`}
        >
          <Files className="w-5 h-5" />
        </button>
        <button
          onClick={onFocusSearch}
          title="Search Projects"
          className="w-full h-11 flex items-center justify-center text-[#a99dbb] hover:text-white transition-colors"
        >
          <Search className="w-5 h-5" />
        </button>
      </div>
    </aside>
  );
};
