import React from "react";

interface LoadingScreenProps {
  asciiArt: string;
  fadingOut: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ asciiArt, fadingOut }) => {
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0d0d15] text-[#cccccc] px-4 motion-safe:transition-opacity duration-500 overflow-hidden ${
        fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="relative z-10 max-w-3xl w-full border border-[#3d3050] bg-[#171421] backdrop-blur-sm rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#21192e] border-b border-[#3d3050] text-xs text-[#c2afda]">
          <span>terminal — bash — 80x24</span>
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#27c93f]" />
          </div>
        </div>
        <div className="p-6 overflow-x-auto">
          {asciiArt ? (
            <pre className="text-[10px] sm:text-xs leading-tight text-[#d6c0fa] whitespace-pre font-mono mb-5">
              {asciiArt}
            </pre>
          ) : (
            <div className="text-lg font-bold text-[#d6c0fa] mb-4">
              DHARANEESH20&apos;S SELF HOSTING
            </div>
          )}
          <div className="space-y-1 text-xs text-[#c2afda]">
            <div>
              <span className="text-[#d6c0fa]">[boot]</span> initializing portal workspace...
            </div>
            <div>
              <span className="text-[#d6c0fa]">[net]</span> probing local service ports...
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#d6c0fa]">[api]</span> connecting to FastAPI backend
              <span className="inline-block w-2 h-3.5 bg-[#cccccc] motion-safe:animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
