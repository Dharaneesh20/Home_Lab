import React from "react";

interface LoadingScreenProps {
  asciiArt: string;
  fadingOut: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ asciiArt, fadingOut }) => {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1e1e1e] text-[#cccccc] px-4 transition-opacity duration-500 ${
        fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="max-w-3xl w-full border border-[#3c3c3c] bg-[#252526] rounded shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#323233] border-b border-[#3c3c3c] text-xs text-[#858585]">
          <span>terminal — bash — 80x24</span>
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
          </div>
        </div>
        <div className="p-6 overflow-x-auto">
          {asciiArt ? (
            <pre className="text-[10px] sm:text-xs leading-tight text-[#4ec9b0] whitespace-pre font-mono mb-5">
              {asciiArt}
            </pre>
          ) : (
            <div className="text-lg font-bold text-[#4ec9b0] mb-4">
              DHARANEESH20&apos;S SELF HOSTING
            </div>
          )}
          <div className="space-y-1 text-xs text-[#9cdcfe]">
            <div>
              <span className="text-[#4ec9b0]">[boot]</span> initializing portal workspace...
            </div>
            <div>
              <span className="text-[#4ec9b0]">[net]</span> probing local service ports...
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#4ec9b0]">[api]</span> connecting to FastAPI backend
              <span className="inline-block w-2 h-3.5 bg-[#cccccc] animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
