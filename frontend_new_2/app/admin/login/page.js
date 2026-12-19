"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { adminApi } from "../../../lib/adminApi";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Forced credential change state
  const [mustChange, setMustChange] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await adminApi("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      if (res.must_change_password) {
        setCurrentPassword(password);
        setPassword("");
        setMustChange(true);
      } else {
        router.push("/admin");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleChangeCredentials = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await adminApi("/auth/change-credentials", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_username: newUsername,
          new_password: newPassword,
        }),
      });
      router.push("/admin");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="section section-dark"
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: "32px 16px",
      }}
    >
      <div
        style={{
          width: "min(460px, 100%)",
          border: "1px solid var(--line-dark)",
          padding: "36px",
          background: "#111",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "24px",
          }}
        >
          <span className="brand">
            dharaneesh20<span>.</span>
          </span>
          <Link href="/" className="text-link">
            Public Site ↗
          </Link>
        </div>

        <p className="section-label">OPERATIONS CONSOLE</p>
        <h1
          className="section-title"
          style={{ fontSize: "clamp(34px, 5vw, 50px)", marginBottom: "24px" }}
        >
          {mustChange ? (
            <>
              UPDATE <em>ACCESS</em>.
            </>
          ) : (
            <>
              ADMIN <em>SIGN IN</em>.
            </>
          )}
        </h1>

        {mustChange && (
          <p
            style={{
              fontFamily: "var(--mono)",
              fontSize: "12px",
              color: "#d3cec5",
              marginBottom: "18px",
              lineHeight: 1.5,
            }}
          >
            Default credentials detected. Change your username and password to
            unlock the Cloudflare tunnel and admin tools.
          </p>
        )}

        {error && (
          <div
            style={{
              marginBottom: "18px",
              padding: "12px 14px",
              background: "rgba(255, 77, 31, 0.14)",
              border: "1px solid var(--orange)",
              color: "#ffb4a2",
              fontFamily: "var(--mono)",
              fontSize: "12px",
            }}
          >
            {error}
          </div>
        )}

        {!mustChange ? (
          <form onSubmit={handleLogin} style={{ display: "grid", gap: "18px" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--mono)",
                  fontSize: "11px",
                  color: "#aaa59d",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  border: "1px solid var(--line-dark)",
                  background: "#0a0a0a",
                  color: "var(--paper)",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--mono)",
                  fontSize: "11px",
                  color: "#aaa59d",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  border: "1px solid var(--line-dark)",
                  background: "#0a0a0a",
                  color: "var(--paper)",
                }}
              />
            </div>

            <button
              type="submit"
              className="button button-orange"
              disabled={loading}
              style={{ width: "100%", marginTop: "6px" }}
            >
              <span>{loading ? "Signing in..." : "Sign in"}</span>
              <span>→</span>
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleChangeCredentials}
            style={{ display: "grid", gap: "18px" }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--mono)",
                  fontSize: "11px",
                  color: "#aaa59d",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  border: "1px solid var(--line-dark)",
                  background: "#0a0a0a",
                  color: "var(--paper)",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--mono)",
                  fontSize: "11px",
                  color: "#aaa59d",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                New Username (min 3 chars)
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  border: "1px solid var(--line-dark)",
                  background: "#0a0a0a",
                  color: "var(--paper)",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontFamily: "var(--mono)",
                  fontSize: "11px",
                  color: "#aaa59d",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                New Password (min 6 chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  border: "1px solid var(--line-dark)",
                  background: "#0a0a0a",
                  color: "var(--paper)",
                }}
              />
            </div>

            <button
              type="submit"
              className="button button-orange"
              disabled={loading}
              style={{ width: "100%", marginTop: "6px" }}
            >
              <span>{loading ? "Saving..." : "Update & Unlock"}</span>
              <span>→</span>
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
