import React from "react";

interface LiveLogModalProps {
  open: boolean;
  onCancel: () => void;
  onContinue: () => void;
}

export const LiveLogModal: React.FC<LiveLogModalProps> = ({
  open,
  onCancel,
  onContinue,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="max-w-md w-full bg-[#252526] border border-[#3c3c3c] border-t-2 border-t-[#dcdcaa] rounded shadow-2xl p-5">
        <p className="text-sm text-[#cccccc] leading-relaxed mb-5">
          ⚠️ Live log mode causes more network traffic and may slow down the application a little. Do you want to continue?
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-3 py-1.5 text-xs bg-[#3c3c3c] hover:bg-[#4e4e4e] text-[#cccccc] rounded"
          >
            Cancel
          </button>
          <button
            onClick={onContinue}
            className="px-3 py-1.5 text-xs bg-[#007acc] hover:bg-[#1f8ad2] text-white font-semibold rounded"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};
