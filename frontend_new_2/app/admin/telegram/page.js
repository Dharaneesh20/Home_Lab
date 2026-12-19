"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminShell } from "../../../components/AdminShell";
import { adminApi } from "../../../lib/adminApi";

export default function TelegramAndAsciiSettingsPage() {
  const router = useRouter();
  const [chatId, setChatId] = useState("");
  const [botToken, setBotToken] = useState("");
  const [maskedToken, setMaskedToken] = useState("");
  const [hasToken, setHasToken] = useState(false);

  const [asciiHome, setAsciiHome] = useState("");
  const [asciiLoading, setAsciiLoading] = useState("");

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await adminApi("/settings");
      setChatId(d.telegram_chat_id || "");
      setHasToken(Boolean(d.has_telegram_token));
      setMaskedToken(d.telegram_token_masked || "");
      setAsciiHome(d.ascii_home || "");
      setAsciiLoading(d.ascii_loading || "");
    } catch (err) {
      if (err.status === 401 || err.status === 403) router.replace("/admin/login");
      else setError(err.message);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveTelegram = async (e) => {
    e.preventDefault();
    setNotice("");
    setError("");
    try {
      await adminApi("/settings", {
        method: "PUT",
        body: JSON.stringify({
          ...(botToken ? { telegram_bot_token: botToken } : {}),
          telegram_chat_id: chatId,
        }),
      });
      setBotToken("");
      setNotice("Telegram configuration saved.");
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleTest = async () => {
    setNotice("");
    setError("");
    try {
      await adminApi("/telegram/test", { method: "POST" });
      setNotice("Test message sent to Telegram!");
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveAscii = async (e) => {
    e.preventDefault();
    setNotice("");
    setError("");
    try {
      await adminApi("/settings", {
        method: "PUT",
        body: JSON.stringify({
          ascii_home: asciiHome,
          ascii_loading: asciiLoading,
        }),
      });
      setNotice("ASCII art saved.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminShell>
      <section className="section section-paper" style={{ paddingTop: "56px" }}>
        <div className="content-wrap">
          <Link href="/admin" className="text-link" style={{ color: "var(--ink)" }}>
            ← Back to Overview
          </Link>
          <p className="section-label" style={{ marginTop: "20px" }}>
            ALERTS &amp; BRANDING
          </p>
          <h1
            className="section-title"
            style={{ fontSize: "clamp(38px, 5.5vw, 68px)", marginBottom: "32px" }}
          >
            TELEGRAM &amp; <em>ASCII</em>.
          </h1>

          {error && (
            <div
              style={{
                marginBottom: "16px",
                padding: "12px 16px",
                background: "#fee2e2",
                color: "#991b1b",
                border: "1px solid #ef4444",
                fontFamily: "var(--mono)",
                fontSize: "13px",
              }}
            >
              {error}
            </div>
          )}
          {notice && (
            <div
              style={{
                marginBottom: "16px",
                padding: "12px 16px",
                background: "#dcfce7",
                color: "#166534",
                border: "1px solid #22c55e",
                fontFamily: "var(--mono)",
                fontSize: "13px",
              }}
            >
              {notice}
            </div>
          )}

          <form
            onSubmit={handleSaveTelegram}
            style={{ display: "grid", gap: "18px", maxWidth: "560px", marginBottom: "56px" }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--mono)",
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                BotFather Token{" "}
                {hasToken ? `(Stored: ${maskedToken} — leave blank to keep)` : ""}
              </label>
              <input
                type="password"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder="123456789:ABCdef..."
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  border: "1px solid var(--line)",
                  background: "#fff",
                  color: "var(--ink)",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--mono)",
                  fontSize: "11px",
                  color: "var(--muted)",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                Telegram Chat ID
              </label>
              <input
                type="text"
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="1115131835"
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  border: "1px solid var(--line)",
                  background: "#fff",
                  color: "var(--ink)",
                }}
              />
            </div>

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <button type="submit" className="button button-orange">
                Save Telegram Config
              </button>
              <button
                type="button"
                onClick={handleTest}
                className="button button-dark"
              >
                Send Test Message
              </button>
            </div>
          </form>

          {/* ASCII Art Customization */}
          <form onSubmit={handleSaveAscii} style={{ display: "grid", gap: "20px" }}>
            <p className="section-label" style={{ margin: 0 }}>
              ASCII ART (WHITESPACE PRESERVED)
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: "24px",
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontFamily: "var(--mono)",
                    fontSize: "11px",
                    color: "var(--muted)",
                    marginBottom: "6px",
                  }}
                >
                  LOADING SCREEN ASCII ART
                </label>
                <textarea
                  rows={8}
                  value={asciiLoading}
                  onChange={(e) => setAsciiLoading(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px",
                    border: "1px solid var(--line)",
                    background: "#fff",
                    fontFamily: "var(--mono)",
                    fontSize: "11px",
                    whiteSpace: "pre",
                  }}
                />
                <pre
                  style={{
                    marginTop: "10px",
                    padding: "12px",
                    background: "var(--ink)",
                    color: "var(--orange)",
                    fontFamily: "var(--mono)",
                    fontSize: "10px",
                    whiteSpace: "pre",
                    overflowX: "auto",
                  }}
                >
                  {asciiLoading}
                </pre>
              </div>

              <div>
                <label
                  style={{
                    display: "block",
                    fontFamily: "var(--mono)",
                    fontSize: "11px",
                    color: "var(--muted)",
                    marginBottom: "6px",
                  }}
                >
                  HOME ASCII ART
                </label>
                <textarea
                  rows={8}
                  value={asciiHome}
                  onChange={(e) => setAsciiHome(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "12px",
                    border: "1px solid var(--line)",
                    background: "#fff",
                    fontFamily: "var(--mono)",
                    fontSize: "11px",
                    whiteSpace: "pre",
                  }}
                />
                <pre
                  style={{
                    marginTop: "10px",
                    padding: "12px",
                    background: "var(--ink)",
                    color: "var(--paper)",
                    fontFamily: "var(--mono)",
                    fontSize: "10px",
                    whiteSpace: "pre",
                    overflowX: "auto",
                  }}
                >
                  {asciiHome}
                </pre>
              </div>
            </div>

            <div>
              <button type="submit" className="button button-orange">
                Save ASCII Art
              </button>
            </div>
          </form>
        </div>
      </section>
    </AdminShell>
  );
}
