"use client";

export function LiveLogModal({ open, onCancel, onContinue }) {
  if (!open) return null;

  return (
    <div className="term-backdrop" role="dialog" aria-modal="true">
      <div
        style={{
          width: "min(460px, 100%)",
          background: "var(--paper)",
          color: "var(--ink)",
          border: "2px solid var(--ink)",
          borderTop: "4px solid var(--orange)",
          padding: "28px",
        }}
      >
        <p className="section-label" style={{ marginBottom: "10px" }}>
          NETWORK WARNING
        </p>
        <p style={{ margin: "0 0 24px", fontSize: "15px", lineHeight: 1.6 }}>
          ⚠️ Live log mode causes more network traffic and may slow down the
          application a little. Do you want to continue?
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
          <button
            type="button"
            onClick={onCancel}
            className="button button-dark"
            style={{ minHeight: "42px" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="button button-orange"
            style={{ minHeight: "42px" }}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
