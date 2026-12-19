import React from "react";
import { FileCode2, FileText, Shield, X } from "lucide-react";

export interface TabItem {
  id: string; // "home" | "admin" | project slug
  label: string;
  closable: boolean;
}

interface TabBarProps {
  tabs: TabItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTab,
  onSelectTab,
  onCloseTab,
}) => {
  return (
    <div className="h-11 bg-[#13111c] border-b border-[#292438] flex items-center overflow-x-auto shrink-0 select-none">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <div
            key={tab.id}
            className={`h-full flex items-center border-r border-[#292438] shrink-0 group transition-colors ${
              isActive
                ? "bg-[#1e182b] text-[#f2e7ff] shadow-[inset_0_-2px_#b194ed]"
                : "text-[#bcb0cc] hover:bg-[#211a2d]"
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className="h-full px-3 flex items-center gap-2 text-xs"
            >
              {tab.id === "home" ? (
                <FileText className="w-3.5 h-3.5 text-[#bca5eb]" />
              ) : tab.id === "admin" ? (
                <Shield className="w-3.5 h-3.5 text-[#9bdab7]" />
              ) : (
                <FileCode2 className="w-3.5 h-3.5 text-[#bca5eb]" />
              )}
              <span>{tab.id === "home" ? "Overview" : tab.label}</span>
            </button>
            {tab.closable && (
              <button
                type="button"
                onClick={() => onCloseTab(tab.id)}
                className="p-1 mr-2 rounded hover:bg-[#3a2b4e] text-[#b9a8cc] hover:text-white"
                aria-label={`Close ${tab.label}`}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
