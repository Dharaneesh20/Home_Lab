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
    <div className="h-9 bg-[#252526] border-b border-[#3c3c3c] flex items-center overflow-x-auto shrink-0 select-none">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <div
            key={tab.id}
            onClick={() => onSelectTab(tab.id)}
            className={`h-full px-3 flex items-center gap-2 text-xs cursor-pointer border-r border-[#3c3c3c] shrink-0 group transition-colors ${
              isActive
                ? "bg-[#1e1e1e] text-white border-t-2 border-t-[#007acc]"
                : "bg-[#2d2d2d] text-[#969696] hover:bg-[#2a2d2e]"
            }`}
          >
            {tab.id === "home" ? (
              <FileText className="w-3.5 h-3.5 text-[#519aba]" />
            ) : tab.id === "admin" ? (
              <Shield className="w-3.5 h-3.5 text-[#4ec9b0]" />
            ) : (
              <FileCode2 className="w-3.5 h-3.5 text-[#e37933]" />
            )}
            <span>{tab.label}</span>
            {tab.closable && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                className="p-0.5 rounded hover:bg-[#3c3c3c] text-[#858585] hover:text-white opacity-70 group-hover:opacity-100"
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
