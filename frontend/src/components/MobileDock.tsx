import React from "react";
import { Files, Home, Search } from "lucide-react";

interface MobileDockProps {
  activeTab: string;
  drawerOpen: boolean;
  onGoHome: () => void;
  onToggleExplorer: () => void;
  onFocusSearch: () => void;
}

export const MobileDock: React.FC<MobileDockProps> = ({
  activeTab,
  drawerOpen,
  onGoHome,
  onToggleExplorer,
  onFocusSearch,
}) => {
  const itemClass = (active: boolean) =>
    `flex flex-col items-center justify-center gap-0.5 px-3.5 py-1.5 rounded-xl text-[10px] transition-all ${
      active
        ? "bg-[#e0cbff] text-[#241438] shadow-sm"
        : "text-[#d6cce2] hover:bg-[#2c213c] active:scale-95"
    }`;

  return (
    <nav
      aria-label="Mobile navigation dock"
      className="lg:hidden fixed bottom-8 left-1/2 -translate-x-1/2 z-40 bg-[#1b1628]/95 backdrop-blur-md border border-[#4a395e] rounded-2xl shadow-2xl px-2 py-1.5 flex items-center gap-1 select-none"
    >
      <button
        type="button"
        onClick={onGoHome}
        className={itemClass(activeTab === "home" && !drawerOpen)}
      >
        <Home className="w-4 h-4" />
        <span>Home</span>
      </button>

      <button
        type="button"
        onClick={onToggleExplorer}
        className={itemClass(drawerOpen)}
      >
        <Files className="w-4 h-4" />
        <span>Projects</span>
      </button>

      <button
        type="button"
        onClick={onFocusSearch}
        className={itemClass(false)}
      >
        <Search className="w-4 h-4" />
        <span>Search</span>
      </button>
    </nav>
  );
};
