import React from "react";
import { Menu, Search, X } from "lucide-react";

interface TitleBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement>;
  onToggleMobileSidebar: () => void;
  onGoHome: () => void;
  onGoAdmin: () => void;
}

const MENU_ITEMS = ["File", "Edit", "Selection", "View", "Go", "Run", "Terminal", "Help"];

export const TitleBar: React.FC<TitleBarProps> = ({
  searchQuery,
  onSearchChange,
  searchInputRef,
  onToggleMobileSidebar,
  onGoHome,
  onGoAdmin,
}) => {
  return (
    <header className="h-9 bg-[#323233] border-b border-[#3c3c3c] flex items-center justify-between px-2 sm:px-3 select-none shrink-0 gap-2">
      {/* Left: mobile drawer button + VS Code menu labels */}
      <div className="flex items-center gap-1 min-w-0">
        <button
          onClick={onToggleMobileSidebar}
          className="md:hidden p-1 rounded hover:bg-[#3c3c3c] text-[#cccccc]"
          aria-label="Toggle Explorer"
        >
          <Menu className="w-4 h-4" />
        </button>
        <button
          onClick={onGoHome}
          className="flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[#3c3c3c] text-xs font-semibold text-[#007acc]"
          title="Dharaneesh20's Self Hosting"
        >
          <span className="w-2.5 h-2.5 rounded-sm bg-[#007acc] inline-block" />
          <span className="hidden sm:inline text-[#cccccc] font-normal">dharaneesh20</span>
        </button>
        <nav className="hidden lg:flex items-center gap-0.5 ml-1">
          {MENU_ITEMS.map((item) => (
            <button
              key={item}
              onClick={item === "Terminal" ? onGoAdmin : onGoHome}
              className="px-2 py-0.5 text-xs text-[#cccccc] hover:bg-[#3c3c3c] rounded transition-colors"
            >
              {item}
            </button>
          ))}
        </nav>
      </div>

      {/* Center: Search box */}
      <div className="flex-1 max-w-md mx-auto">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-[#858585] absolute left-2.5 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search projects (name, stack, slug)..."
            className="w-full h-6 pl-8 pr-7 bg-[#252526] border border-[#3c3c3c] focus:border-[#007acc] rounded text-xs text-[#cccccc] placeholder-[#858585] outline-none"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-1.5 text-[#858585] hover:text-[#cccccc]"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Right: Window controls decorative */}
      <div className="hidden sm:flex items-center gap-2 text-xs text-[#858585]">
        <span className="text-[11px]">Self-Hosting Portal</span>
      </div>
    </header>
  );
};
