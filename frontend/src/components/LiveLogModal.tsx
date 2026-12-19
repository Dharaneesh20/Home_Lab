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
      <div className="max-w-md w-full bg-[#171421] border border-[#362c46] border-t-2 border-t-[#dcdcaa] rounded shadow-2xl p-5">
        <p className="text-sm text-[#d7cee3] leading-relaxed mb-5">
          ⚠️ Live log mode causes more network traffic and may slow down the application a little. Do you want to continue?
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="px-3 py-1.5 text-xs bg-[#362c46] hover:bg-[#544662] text-[#d7cee3] rounded"
          >
            Cancel
          </button>
          <button
            onClick={onContinue}
            className="px-3 py-1.5 text-xs bg-[#7651ae] hover:bg-[#8963c4] text-white font-semibold rounded"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};
