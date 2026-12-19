import React from "react";
import { Search, Terminal, X } from "lucide-react";

interface TitleBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement>;
  onGoHome: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  searchQuery,
  onSearchChange,
  searchInputRef,
  onGoHome,
}) => (
  <header className="lab-titlebar">
    <button type="button" onClick={onGoHome} className="lab-brand" aria-label="Home Lab">
      <span className="lab-brand-icon"><Terminal size={16} aria-hidden="true" /></span>
      <span className="hidden sm:inline">Home Lab</span>
    </button>

    <div className="lab-search">
      <Search size={15} aria-hidden="true" />
      <input
        ref={searchInputRef}
        type="search"
        aria-label="Search projects"
        placeholder="Search projects…"
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      {searchQuery && (
        <button type="button" onClick={() => {
          onSearchChange("");
          searchInputRef.current?.focus();
        }} aria-label="Clear search">
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  </header>
);
