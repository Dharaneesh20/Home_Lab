import React from "react";
import { Radio, Server } from "lucide-react";

interface StatusBarProps {
  tunnelStatus: string;
  liveCount: number;
  totalCount: number;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  tunnelStatus,
  liveCount,
  totalCount,
}) => {
  const statusLabel =
    tunnelStatus === "running"
      ? "Tunnel: Online"
      : tunnelStatus === "starting"
      ? "Tunnel: Starting"
      : tunnelStatus === "blocked"
      ? "Tunnel: Awaiting Admin Setup"
      : "Tunnel: Offline";

  return (
    <footer className="h-7 border-t border-[#30263e] bg-[#15111f] text-[#d2c5e4] px-3 flex items-center justify-between text-[11px] shrink-0 select-none">
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5 font-medium">
          <Radio className="w-3.5 h-3.5" style={{ color: tunnelStatus === "running" ? "#94e3b7" : undefined }} />
          {statusLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <Server className="w-3.5 h-3.5" />
          Live Projects: {liveCount}/{totalCount}
        </span>
      </div>
      <div className="hidden sm:flex items-center gap-3 text-[#b7a9c9]">
        <span>UTF-8</span>
        <span>JetBrains Mono</span>
      </div>
    </footer>
  );
};
