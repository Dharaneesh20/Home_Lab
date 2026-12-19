"use client";

export function BootScreen({ asciiArt, fadingOut, visible }) {
  if (!visible) return null;

  return (
    <div className={`boot-overlay${fadingOut ? " is-fading" : ""}`}>
      <div className="boot-card">
        <div className="boot-bar">
          <span>WORKSTATION // BOOT SEQUENCE</span>
          <span>PORTAL:7000</span>
        </div>
        <div style={{ padding: "24px" }}>
          {asciiArt ? (
            <pre className="boot-ascii">{asciiArt}</pre>
          ) : (
            <div
              style={{
                fontFamily: "var(--display)",
                fontSize: "28px",
                fontWeight: 700,
                color: "var(--orange)",
                marginBottom: "16px",
              }}
            >
              DHARANEESH20 // HOMELAB
            </div>
          )}
          <div className="boot-lines">
            <div>
              <span style={{ color: "var(--orange)" }}>[boot]</span>{" "}
              initializing self-hosted portfolio...
            </div>
            <div>
              <span style={{ color: "var(--orange)" }}>[net]</span>{" "}
              probing local service ports...
            </div>
            <div>
              <span style={{ color: "var(--orange)" }}>[api]</span>{" "}
              syncing catalog &amp; tunnel state...
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
