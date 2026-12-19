import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Save,
  Send,
  Square,
  Terminal,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import type { AdminAuthMe, AdminSettings, Project, ProjectService, TunnelStatus } from "../types";
import { LiveLogModal } from "./LiveLogModal";

interface AdminViewProps {
  onProjectsChanged: () => void;
  onSettingsChanged: () => void;
  onTunnelChanged: (status: string) => void;
}

type AdminSection = "projects" | "tunnel" | "telegram" | "ascii" | "logs";

const EMPTY_SERVICE: ProjectService = {
  name: "web",
  port: 3000,
  route_prefix: "/",
  strip_prefix: true,
  log_source: { type: "file", target: "" },
};

const EMPTY_PROJECT: Project = {
  name: "",
  slug: "",
  short_description: "",
  about: "",
  problem_statement: "",
  tech_stack: [],
  repo_url: "",
  services: [{ ...EMPTY_SERVICE }],
};

export const AdminView: React.FC<AdminViewProps> = ({
  onProjectsChanged,
  onSettingsChanged,
  onTunnelChanged,
}) => {
  const [auth, setAuth] = useState<AdminAuthMe | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loginUser, setLoginUser] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  // Forced credential change
  const [curPass, setCurPass] = useState("");
  const [newUser, setNewUser] = useState("");
  const [newPass, setNewPass] = useState("");
  const [changeError, setChangeError] = useState<string | null>(null);

  const [section, setSection] = useState<AdminSection>("projects");

  // Projects state
  const [projects, setProjects] = useState<Project[]>([]);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [formProject, setFormProject] = useState<Project>(EMPTY_PROJECT);
  const [techInput, setTechInput] = useState("");
  const [projectMsg, setProjectMsg] = useState<string | null>(null);
  const [deleteConfirmSlug, setDeleteConfirmSlug] = useState<string | null>(null);

  // Tunnel state
  const [tunnel, setTunnel] = useState<TunnelStatus | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [tunnelLogLinesCount, setTunnelLogLinesCount] = useState(100);
  const [tunnelLogLines, setTunnelLogLines] = useState<string[]>([]);
  const [tunnelLogLoading, setTunnelLogLoading] = useState(false);
  const [tunnelLogError, setTunnelLogError] = useState<string | null>(null);
  const [tunnelLiveMode, setTunnelLiveMode] = useState(false);
  const [showTunnelLiveModal, setShowTunnelLiveModal] = useState(false);
  const tunnelWsRef = useRef<WebSocket | null>(null);
  const tunnelLogContainerRef = useRef<HTMLPreElement>(null);

  // Settings (Telegram + ASCII)
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [tgToken, setTgToken] = useState("");
  const [tgChatId, setTgChatId] = useState("");
  const [asciiHome, setAsciiHome] = useState("");
  const [asciiLoading, setAsciiLoading] = useState("");
  const [cronEnabled, setCronEnabled] = useState(false);
  const [cronTime, setCronTime] = useState("04:00");
  const [notifyDelaySeconds, setNotifyDelaySeconds] = useState(15);
  const [cronMsg, setCronMsg] = useState<string | null>(null);
  const [settingsMsg, setSettingsMsg] = useState<string | null>(null);

  // Logs state
  const [logSlug, setLogSlug] = useState("");
  const [logService, setLogService] = useState("");
  const [logLinesCount, setLogLinesCount] = useState(100);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [logLoading, setLogLoading] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [liveMode, setLiveMode] = useState(false);
  const [showLiveModal, setShowLiveModal] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const logContainerRef = useRef<HTMLPreElement>(null);

  const stopLiveLogs = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setLiveMode(false);
  }, []);

  const stopTunnelLiveLogs = useCallback(() => {
    if (tunnelWsRef.current) {
      tunnelWsRef.current.close();
      tunnelWsRef.current = null;
    }
    setTunnelLiveMode(false);
  }, []);

  // Close live log stream on tab change, page hide, or unmount
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        stopLiveLogs();
        stopTunnelLiveLogs();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stopLiveLogs();
      stopTunnelLiveLogs();
    };
  }, [stopLiveLogs, stopTunnelLiveLogs]);

  useEffect(() => {
    if (section !== "logs") {
      stopLiveLogs();
    }
    if (section !== "tunnel") {
      stopTunnelLiveLogs();
    }
  }, [section, stopLiveLogs, stopTunnelLiveLogs]);

  const loadAdminData = useCallback(async () => {
    try {
      const [projRes, setRes, tunRes] = await Promise.all([
        api.adminListProjects(),
        api.adminGetSettings(),
        api.adminGetTunnel(),
      ]);
      setProjects(projRes.projects);
      if (projRes.projects.length > 0 && !logSlug) {
        const first = projRes.projects[0];
        setLogSlug(first.slug);
        if (first.services.length > 0) setLogService(first.services[0].name);
      }
      setSettings(setRes);
      setTgChatId(setRes.telegram_chat_id);
      setAsciiHome(setRes.ascii_home);
      setAsciiLoading(setRes.ascii_loading);
      setCronEnabled(setRes.tunnel_cron_enabled);
      setCronTime(setRes.tunnel_cron_time || "04:00");
      setNotifyDelaySeconds(setRes.tunnel_notify_delay_seconds ?? 15);
      setTunnel(tunRes);
      onTunnelChanged(tunRes.status);
    } catch {
      // handled per-action
    }
  }, [logSlug, onTunnelChanged]);

  useEffect(() => {
    api
      .adminMe()
      .then((me) => {
        setAuth(me);
        if (!me.must_change_password) {
          loadAdminData();
        }
      })
      .catch(() => setAuth(null))
      .finally(() => setCheckingAuth(false));
  }, [loadAdminData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const me = await api.adminLogin(loginUser, loginPass);
      setAuth(me);
      setLoginPass("");
      if (!me.must_change_password) {
        await loadAdminData();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Login failed");
    }
  };

  const handleChangeCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangeError(null);
    try {
      const res = await api.adminChangeCredentials(curPass, newUser, newPass);
      setAuth({ authenticated: true, username: res.username, must_change_password: false });
      setCurPass("");
      setNewPass("");
      await loadAdminData();
    } catch (err) {
      setChangeError(err instanceof Error ? err.message : "Failed to change credentials");
    }
  };

  const handleLogout = async () => {
    stopLiveLogs();
    stopTunnelLiveLogs();
    await api.adminLogout();
    setAuth(null);
  };

  const startNewProject = () => {
    setEditingSlug(null);
    setFormProject({ ...EMPTY_PROJECT, services: [{ ...EMPTY_SERVICE }] });
    setTechInput("");
    setProjectMsg(null);
  };

  const startEditProject = (p: Project) => {
    setEditingSlug(p.slug);
    setFormProject(JSON.parse(JSON.stringify(p)));
    setTechInput(p.tech_stack.join(", "));
    setProjectMsg(null);
  };

  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjectMsg(null);
    const payload: Project = {
      ...formProject,
      tech_stack: techInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (editingSlug) {
        await api.adminUpdateProject(editingSlug, payload);
        setProjectMsg("Project updated.");
      } else {
        await api.adminCreateProject(payload);
        setProjectMsg("Project created.");
      }
      const res = await api.adminListProjects();
      setProjects(res.projects);
      onProjectsChanged();
      if (!editingSlug) {
        setEditingSlug(payload.slug);
      }
    } catch (err) {
      setProjectMsg(err instanceof Error ? err.message : "Save failed");
    }
  };

  const confirmDeleteProject = async () => {
    if (!deleteConfirmSlug) return;
    try {
      await api.adminDeleteProject(deleteConfirmSlug);
      setDeleteConfirmSlug(null);
      if (editingSlug === deleteConfirmSlug) startNewProject();
      const res = await api.adminListProjects();
      setProjects(res.projects);
      onProjectsChanged();
    } catch (err) {
      setProjectMsg(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const saveSettings = async (fields: {
    telegram_bot_token?: string;
    telegram_chat_id?: string;
    ascii_home?: string;
    ascii_loading?: string;
    tunnel_cron_enabled?: boolean;
    tunnel_cron_time?: string;
    tunnel_notify_delay_seconds?: number;
  }) => {
    setSettingsMsg(null);
    try {
      const updated = await api.adminUpdateSettings(fields);
      setSettings(updated);
      setTgToken("");
      setSettingsMsg("Settings saved.");
      onSettingsChanged();
    } catch (err) {
      setSettingsMsg(err instanceof Error ? err.message : "Failed to save settings");
    }
  };

  const testTelegram = async () => {
    setSettingsMsg(null);
    try {
      await api.adminTestTelegram();
      setSettingsMsg("Test message sent to Telegram!");
    } catch (err) {
      setSettingsMsg(err instanceof Error ? err.message : "Telegram test failed");
    }
  };

  const saveCronSchedule = async () => {
    setCronMsg(null);
    try {
      const updated = await api.adminUpdateSettings({
        tunnel_cron_enabled: cronEnabled,
        tunnel_cron_time: cronTime,
        tunnel_notify_delay_seconds: notifyDelaySeconds,
      });
      setSettings(updated);
      setCronMsg("Schedule saved.");
    } catch (err) {
      setCronMsg(err instanceof Error ? err.message : "Failed to save schedule");
    }
  };

  const refreshTunnel = async () => {
    const t = await api.adminGetTunnel();
    setTunnel(t);
    onTunnelChanged(t.status);
  };

  const restartTunnel = async () => {
    const t = await api.adminRestartTunnel();
    setTunnel(t);
    onTunnelChanged(t.status);
  };

  const stopTunnel = async () => {
    const t = await api.adminStopTunnel();
    setTunnel(t);
    onTunnelChanged(t.status);
  };

  const fetchTunnelLogsOnce = async () => {
    setTunnelLogLoading(true);
    setTunnelLogError(null);
    try {
      const res = await api.adminFetchTunnelLogs(tunnelLogLinesCount);
      setTunnelLogLines(res.lines);
    } catch (err) {
      setTunnelLogError(err instanceof Error ? err.message : "Failed to fetch tunnel logs");
    } finally {
      setTunnelLogLoading(false);
    }
  };

  const startTunnelLiveLogs = () => {
    stopTunnelLiveLogs();
    setTunnelLogError(null);
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/api/admin/tunnel/logs/ws?lines=${tunnelLogLinesCount}`;
    const ws = new WebSocket(wsUrl);
    tunnelWsRef.current = ws;
    setTunnelLiveMode(true);

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "snapshot" && Array.isArray(msg.lines)) {
          setTunnelLogLines(msg.lines);
        } else if (msg.type === "line" && typeof msg.line === "string") {
          setTunnelLogLines((prev) => [...prev.slice(-500), msg.line]);
        }
      } catch {
        // ignore
      }
    };
    ws.onerror = () => {
      setTunnelLogError("Tunnel live log WebSocket disconnected");
      setTunnelLiveMode(false);
    };
    ws.onclose = () => {
      setTunnelLiveMode(false);
      tunnelWsRef.current = null;
    };
  };

  useEffect(() => {
    if (tunnelLogContainerRef.current) {
      tunnelLogContainerRef.current.scrollTop = tunnelLogContainerRef.current.scrollHeight;
    }
  }, [tunnelLogLines]);

  const fetchLogsOnce = async () => {
    if (!logSlug || !logService) return;
    setLogLoading(true);
    setLogError(null);
    try {
      const res = await api.adminFetchLogs(logSlug, logService, logLinesCount);
      setLogLines(res.lines);
    } catch (err) {
      setLogError(err instanceof Error ? err.message : "Failed to fetch logs");
    } finally {
      setLogLoading(false);
    }
  };

  const startLiveLogs = () => {
    if (!logSlug || !logService) return;
    stopLiveLogs();
    setLogError(null);
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/api/admin/logs/${encodeURIComponent(
      logSlug
    )}/${encodeURIComponent(logService)}/ws?lines=${logLinesCount}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    setLiveMode(true);

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === "snapshot" && Array.isArray(msg.lines)) {
          setLogLines(msg.lines);
        } else if (msg.type === "line" && typeof msg.line === "string") {
          setLogLines((prev) => [...prev.slice(-1000), msg.line]);
        } else if (msg.type === "error") {
          setLogError(msg.detail || "Log stream error");
        }
      } catch {
        // ignore
      }
    };
    ws.onerror = () => {
      setLogError("WebSocket log stream disconnected");
      setLiveMode(false);
    };
    ws.onclose = () => {
      setLiveMode(false);
      wsRef.current = null;
    };
  };

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logLines]);

  if (checkingAuth) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-[#aea1bf] gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Checking admin session...
      </div>
    );
  }

  // Login screen
  if (!auth?.authenticated) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-[#171421] border border-[#362c46] border-t-2 border-t-[#7651ae] rounded p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <KeyRound className="w-4 h-4 text-[#7651ae]" />
            Admin Sign In
          </div>
          {authError && <div className="text-xs text-[#f48771] bg-[#5a1d1d]/40 p-2 rounded">{authError}</div>}
          <div>
            <label className="block text-xs text-[#aea1bf] mb-1">Username</label>
            <input
              type="text"
              value={loginUser}
              onChange={(e) => setLoginUser(e.target.value)}
              className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] focus:border-[#7651ae] rounded text-xs text-white outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-[#aea1bf] mb-1">Password</label>
            <input
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] focus:border-[#7651ae] rounded text-xs text-white outline-none"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full py-2 bg-[#7651ae] hover:bg-[#8963c4] text-white text-xs font-semibold rounded"
          >
            Sign In
          </button>
        </form>
      </div>
    );
  }

  // Forced credential change
  if (auth.must_change_password) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <form
          onSubmit={handleChangeCredentials}
          className="w-full max-w-md bg-[#171421] border border-[#362c46] border-t-2 border-t-[#dcdcaa] rounded p-6 space-y-4"
        >
          <div className="text-sm font-semibold text-[#dcdcaa]">
            Default Credentials Must Be Changed
          </div>
          <p className="text-xs text-[#d7cee3]/80">
            For security, you must change the default username and password before the Cloudflare tunnel or admin tools can start.
          </p>
          {changeError && (
            <div className="text-xs text-[#f48771] bg-[#5a1d1d]/40 p-2 rounded">{changeError}</div>
          )}
          <div>
            <label className="block text-xs text-[#aea1bf] mb-1">Current Password</label>
            <input
              type="password"
              value={curPass}
              onChange={(e) => setCurPass(e.target.value)}
              className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-[#aea1bf] mb-1">New Username (min 3 chars)</label>
            <input
              type="text"
              value={newUser}
              onChange={(e) => setNewUser(e.target.value)}
              minLength={3}
              className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-[#aea1bf] mb-1">New Password (min 6 chars)</label>
            <input
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              minLength={6}
              className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full py-2 bg-[#7651ae] hover:bg-[#8963c4] text-white text-xs font-semibold rounded"
          >
            Update Credentials &amp; Unlock Portal
          </button>
        </form>
      </div>
    );
  }

  const selectedLogProject = projects.find((p) => p.slug === logSlug);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Admin sub-nav */}
      <div className="bg-[#171421] border-b border-[#362c46] px-4 py-2 flex items-center justify-between gap-4 flex-wrap shrink-0">
        <div className="flex items-center gap-1 flex-wrap">
          {(["projects", "tunnel", "telegram", "ascii", "logs"] as AdminSection[]).map((s) => (
            <button
              key={s}
              onClick={() => setSection(s)}
              className={`px-3 py-1 text-xs rounded capitalize transition-colors ${
                section === s
                  ? "bg-[#7651ae] text-white font-semibold"
                  : "text-[#d7cee3] hover:bg-[#362c46]"
              }`}
            >
              {s === "ascii" ? "ASCII Art" : s}
            </button>
          ))}
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-[#d7cee3] hover:text-white hover:bg-[#362c46] rounded"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out ({auth.username})
        </button>
      </div>

      {/* Section body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-24 lg:pb-5 max-w-6xl w-full mx-auto">
        {section === "projects" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Project list */}
            <div className="bg-[#171421] border border-[#362c46] rounded p-4 space-y-3 h-fit">
              <div className="flex items-center justify-between">
                <h2 className="text-xs uppercase tracking-wider text-[#aea1bf]">Projects</h2>
                <button
                  onClick={startNewProject}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-[#7651ae] hover:bg-[#8963c4] text-white rounded"
                >
                  <Plus className="w-3.5 h-3.5" /> New
                </button>
              </div>
              <div className="space-y-1">
                {projects.map((p) => (
                  <div
                    key={p.slug}
                    className={`flex items-center justify-between px-2.5 py-2 rounded text-xs cursor-pointer ${
                      editingSlug === p.slug ? "bg-[#312348] text-white" : "hover:bg-[#221b2f]"
                    }`}
                    onClick={() => startEditProject(p)}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{p.name}</div>
                      <div className="text-[10px] text-[#aea1bf]">/p/{p.slug}/</div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirmSlug(p.slug);
                      }}
                      className="p-1 text-[#aea1bf] hover:text-[#f48771]"
                      title="Delete project"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {projects.length === 0 && (
                  <div className="text-xs text-[#aea1bf] italic py-2">No projects yet.</div>
                )}
              </div>
            </div>

            {/* Project editor form */}
            <form
              onSubmit={saveProject}
              className="lg:col-span-2 bg-[#171421] border border-[#362c46] rounded p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  {editingSlug ? `Edit: ${editingSlug}` : "Add New Project"}
                </h2>
                {projectMsg && <span className="text-xs text-[#4ec9b0]">{projectMsg}</span>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#aea1bf] mb-1">Name</label>
                  <input
                    type="text"
                    value={formProject.name}
                    onChange={(e) => setFormProject({ ...formProject, name: e.target.value })}
                    className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#aea1bf] mb-1">Slug</label>
                  <input
                    type="text"
                    value={formProject.slug}
                    onChange={(e) => setFormProject({ ...formProject, slug: e.target.value })}
                    className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                    placeholder="kratos"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#aea1bf] mb-1">Short Description</label>
                <input
                  type="text"
                  value={formProject.short_description}
                  onChange={(e) =>
                    setFormProject({ ...formProject, short_description: e.target.value })
                  }
                  className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#aea1bf] mb-1">
                    Tech Stack (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={techInput}
                    onChange={(e) => setTechInput(e.target.value)}
                    placeholder="React, FastAPI, MongoDB"
                    className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#aea1bf] mb-1">GitHub Repo URL</label>
                  <input
                    type="url"
                    value={formProject.repo_url}
                    onChange={(e) => setFormProject({ ...formProject, repo_url: e.target.value })}
                    placeholder="https://github.com/Dharaneesh20/repo"
                    className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#aea1bf] mb-1">Problem Statement</label>
                <textarea
                  rows={2}
                  value={formProject.problem_statement}
                  onChange={(e) =>
                    setFormProject({ ...formProject, problem_statement: e.target.value })
                  }
                  className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#aea1bf] mb-1">About (Markdown)</label>
                <textarea
                  rows={4}
                  value={formProject.about}
                  onChange={(e) => setFormProject({ ...formProject, about: e.target.value })}
                  className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none font-mono"
                />
              </div>

              {/* Services */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-[#aea1bf]">Services</label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormProject({
                        ...formProject,
                        services: [...formProject.services, { ...EMPTY_SERVICE }],
                      })
                    }
                    className="text-xs text-[#d2b6ff] hover:underline"
                  >
                    + Add Service
                  </button>
                </div>

                {formProject.services.map((svc, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#100e19] border border-[#362c46] rounded space-y-2"
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        placeholder="Name (e.g. api)"
                        value={svc.name}
                        onChange={(e) => {
                          const next = [...formProject.services];
                          next[idx] = { ...svc, name: e.target.value };
                          setFormProject({ ...formProject, services: next });
                        }}
                        className="px-2 py-1 bg-[#171421] border border-[#362c46] rounded text-xs text-white outline-none"
                        required
                      />
                      <input
                        type="number"
                        placeholder="Port"
                        value={svc.port}
                        onChange={(e) => {
                          const next = [...formProject.services];
                          next[idx] = { ...svc, port: Number(e.target.value) };
                          setFormProject({ ...formProject, services: next });
                        }}
                        className="px-2 py-1 bg-[#171421] border border-[#362c46] rounded text-xs text-white outline-none"
                        required
                      />
                      <input
                        type="text"
                        placeholder="Prefix (/ or /api)"
                        value={svc.route_prefix}
                        onChange={(e) => {
                          const next = [...formProject.services];
                          next[idx] = { ...svc, route_prefix: e.target.value };
                          setFormProject({ ...formProject, services: next });
                        }}
                        className="px-2 py-1 bg-[#171421] border border-[#362c46] rounded text-xs text-white outline-none"
                        required
                      />
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] text-[#d7cee3]">
                          <input
                            type="checkbox"
                            checked={svc.strip_prefix}
                            onChange={(e) => {
                              const next = [...formProject.services];
                              next[idx] = { ...svc, strip_prefix: e.target.checked };
                              setFormProject({ ...formProject, services: next });
                            }}
                          />
                          Strip
                        </label>
                        {formProject.services.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = formProject.services.filter((_, i) => i !== idx);
                              setFormProject({ ...formProject, services: next });
                            }}
                            className="text-xs text-[#f48771] hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={svc.log_source?.type || "file"}
                        onChange={(e) => {
                          const next = [...formProject.services];
                          next[idx] = {
                            ...svc,
                            log_source: {
                              type: e.target.value as "file" | "docker",
                              target: svc.log_source?.target || "",
                            },
                          };
                          setFormProject({ ...formProject, services: next });
                        }}
                        className="px-2 py-1 bg-[#171421] border border-[#362c46] rounded text-xs text-white outline-none"
                      >
                        <option value="file">Log File Path</option>
                        <option value="docker">Docker Container</option>
                      </select>
                      <input
                        type="text"
                        placeholder={
                          svc.log_source?.type === "docker"
                            ? "Container name (e.g. kratos-api)"
                            : "/var/log/app.log"
                        }
                        value={svc.log_source?.target || ""}
                        onChange={(e) => {
                          const next = [...formProject.services];
                          next[idx] = {
                            ...svc,
                            log_source: {
                              type: svc.log_source?.type || "file",
                              target: e.target.value,
                            },
                          };
                          setFormProject({ ...formProject, services: next });
                        }}
                        className="sm:col-span-2 px-2 py-1 bg-[#171421] border border-[#362c46] rounded text-xs text-white outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#7651ae] hover:bg-[#8963c4] text-white text-xs font-semibold rounded"
              >
                <Save className="w-3.5 h-3.5" /> Save Project
              </button>
            </form>
          </div>
        )}

        {section === "tunnel" && (
          <div className="bg-[#171421] border border-[#362c46] rounded p-5 max-w-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Cloudflare Quick Tunnel</h2>
              <button
                onClick={refreshTunnel}
                className="inline-flex items-center gap-1 text-xs text-[#dcc7fa] hover:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-[#100e19] border border-[#362c46] rounded">
                <div className="text-[#aea1bf] mb-1">Status</div>
                <div className="font-semibold text-[#4ec9b0] uppercase">
                  {tunnel?.status || "unknown"}
                </div>
              </div>
              <div className="p-3 bg-[#100e19] border border-[#362c46] rounded">
                <div className="text-[#aea1bf] mb-1">Uptime</div>
                <div className="font-semibold text-white">{tunnel?.uptime_seconds ?? 0}s</div>
              </div>
            </div>
            <div className="p-3 bg-[#100e19] border border-[#362c46] rounded flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-[#aea1bf]">Current Public URL</div>
                <div className="text-xs text-[#dcc7fa] truncate select-all cursor-text">
                  {tunnel?.url || "Not active"}
                </div>
              </div>
              {tunnel?.url && (
                <button
                  type="button"
                  onClick={async () => {
                    const text = tunnel.url!;
                    try {
                      if (navigator.clipboard && window.isSecureContext) {
                        await navigator.clipboard.writeText(text);
                      } else {
                        throw new Error("fallback");
                      }
                    } catch {
                      const ta = document.createElement("textarea");
                      ta.value = text;
                      ta.style.position = "fixed";
                      ta.style.opacity = "0";
                      document.body.appendChild(ta);
                      ta.focus();
                      ta.select();
                      document.execCommand("copy");
                      document.body.removeChild(ta);
                    }
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#362c46] hover:bg-[#544662] text-xs rounded shrink-0"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-[#4ec9b0]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedUrl ? "Copied" : "Copy"}
                </button>
              )}
            </div>
            {tunnel?.last_error && (
              <div className="text-xs text-[#f48771] bg-[#5a1d1d]/30 p-2.5 rounded">
                Last error: {tunnel.last_error}
              </div>
            )}
            <div className="flex items-center gap-3">
              <button
                onClick={restartTunnel}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#7651ae] hover:bg-[#8963c4] text-white text-xs font-semibold rounded"
              >
                <Play className="w-3.5 h-3.5" /> Re-run tunnel / get new URL
              </button>
              <button
                onClick={stopTunnel}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#362c46] hover:bg-[#5a1d1d] text-white text-xs rounded"
              >
                <Square className="w-3.5 h-3.5" /> Stop tunnel
              </button>
            </div>

            {/* Auto-Refresh Cron Job & Telegram Delay */}
            <div className="pt-4 border-t border-[#362c46] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white">
                  Auto-Refresh Schedule (Cron Job)
                </h3>
                {cronMsg && <span className="text-xs text-[#4ec9b0]">{cronMsg}</span>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center bg-[#100e19] border border-[#362c46] rounded p-3">
                <label className="flex items-center gap-2 text-xs text-[#d7cee3] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cronEnabled}
                    onChange={(e) => setCronEnabled(e.target.checked)}
                  />
                  Enable daily tunnel refresh
                </label>

                <div className="flex items-center gap-2 justify-between sm:justify-end">
                  <label className="text-xs text-[#aea1bf]">Daily time (HH:MM):</label>
                  <input
                    type="text"
                    value={cronTime}
                    onChange={(e) => setCronTime(e.target.value)}
                    placeholder="04:00"
                    maxLength={5}
                    className="w-20 px-2.5 py-1 bg-[#171421] border border-[#362c46] focus:border-[#7651ae] rounded text-xs text-white text-center font-mono outline-none"
                  />
                </div>
              </div>

              <div className="bg-[#100e19] border border-[#362c46] rounded p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#d7cee3]">
                    Post-restart wake-up delay before Telegram notification
                  </span>
                  <span className="px-2 py-0.5 bg-[#312348] text-[#dcc7fa] rounded font-semibold">
                    {notifyDelaySeconds}s
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={120}
                  step={1}
                  value={notifyDelaySeconds}
                  onChange={(e) => setNotifyDelaySeconds(Number(e.target.value))}
                  className="w-full accent-[#7651ae] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-[#aea1bf]">
                  <span>5s</span>
                  <span>60s</span>
                  <span>120s</span>
                </div>
              </div>

              <button
                onClick={saveCronSchedule}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#7651ae] hover:bg-[#8963c4] text-white text-xs font-semibold rounded"
              >
                <Save className="w-3.5 h-3.5" /> Save Schedule
              </button>
            </div>

            {/* Cloudflared Logs */}
            <div className="pt-4 border-t border-[#362c46] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xs font-semibold text-white">Cloudflared Tunnel Logs</h3>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={tunnelLogLinesCount}
                    onChange={(e) => setTunnelLogLinesCount(Math.max(1, Number(e.target.value)))}
                    className="w-20 px-2 py-1 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                    title="Lines to fetch"
                  />
                  <button
                    onClick={fetchTunnelLogsOnce}
                    disabled={tunnelLogLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#7651ae] hover:bg-[#8963c4] disabled:opacity-50 text-white text-xs font-semibold rounded"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    {tunnelLogLoading ? "Fetching..." : "Fetch logs"}
                  </button>
                  <label className="flex items-center gap-2 text-xs text-[#d7cee3] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tunnelLiveMode}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setShowTunnelLiveModal(true);
                        } else {
                          stopTunnelLiveLogs();
                        }
                      }}
                    />
                    Live log mode
                  </label>
                </div>
              </div>

              {tunnelLogError && (
                <div className="text-xs text-[#f48771] bg-[#5a1d1d]/30 p-2 rounded">
                  {tunnelLogError}
                </div>
              )}

              <pre
                ref={tunnelLogContainerRef}
                className="h-64 overflow-auto p-3 bg-[#100e19] border border-[#362c46] rounded text-[11px] text-[#d7cee3] font-mono whitespace-pre-wrap"
              >
                {tunnelLogLines.length > 0
                  ? tunnelLogLines.join("\n")
                  : "No tunnel logs fetched yet. Click 'Fetch logs' or enable Live log mode."}
              </pre>
            </div>
          </div>
        )}

        {section === "telegram" && (
          <div className="bg-[#171421] border border-[#362c46] rounded p-5 max-w-xl space-y-4">
            <h2 className="text-sm font-semibold text-white">Telegram Notifications</h2>
            {settingsMsg && <div className="text-xs text-[#4ec9b0]">{settingsMsg}</div>}
            <div>
              <label className="block text-xs text-[#aea1bf] mb-1">
                BotFather Token {settings?.has_telegram_token ? `(Stored: ${settings.telegram_token_masked})` : "(Not set)"}
              </label>
              <input
                type="password"
                value={tgToken}
                onChange={(e) => setTgToken(e.target.value)}
                placeholder="Enter new BotFather token to set/update"
                className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#aea1bf] mb-1">Chat ID</label>
              <input
                type="text"
                value={tgChatId}
                onChange={(e) => setTgChatId(e.target.value)}
                placeholder="e.g. 123456789"
                className="w-full px-3 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() =>
                  saveSettings({
                    ...(tgToken ? { telegram_bot_token: tgToken } : {}),
                    telegram_chat_id: tgChatId,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#7651ae] hover:bg-[#8963c4] text-white text-xs font-semibold rounded"
              >
                <Save className="w-3.5 h-3.5" /> Save Telegram Config
              </button>
              <button
                onClick={testTelegram}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#362c46] hover:bg-[#544662] text-white text-xs rounded"
              >
                <Send className="w-3.5 h-3.5" /> Send test message
              </button>
            </div>
          </div>
        )}

        {section === "ascii" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">ASCII Art Customization</h2>
              <div className="flex items-center gap-3">
                {settingsMsg && <span className="text-xs text-[#4ec9b0]">{settingsMsg}</span>}
                <button
                  onClick={() =>
                    saveSettings({ ascii_home: asciiHome, ascii_loading: asciiLoading })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#7651ae] hover:bg-[#8963c4] text-white text-xs font-semibold rounded"
                >
                  <Save className="w-3.5 h-3.5" /> Save ASCII Art
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#171421] border border-[#362c46] rounded p-4 space-y-2">
                <label className="block text-xs text-[#aea1bf]">Home Page ASCII Art</label>
                <textarea
                  rows={8}
                  value={asciiHome}
                  onChange={(e) => setAsciiHome(e.target.value)}
                  className="w-full p-2 bg-[#100e19] border border-[#362c46] rounded text-xs text-white font-mono whitespace-pre outline-none"
                />
                <div className="text-[11px] text-[#aea1bf]">Live Preview:</div>
                <pre className="p-3 bg-[#100e19] border border-[#362c46] rounded text-[10px] leading-tight text-[#4ec9b0] whitespace-pre overflow-x-auto">
                  {asciiHome}
                </pre>
              </div>

              <div className="bg-[#171421] border border-[#362c46] rounded p-4 space-y-2">
                <label className="block text-xs text-[#aea1bf]">Loading Screen ASCII Art</label>
                <textarea
                  rows={8}
                  value={asciiLoading}
                  onChange={(e) => setAsciiLoading(e.target.value)}
                  className="w-full p-2 bg-[#100e19] border border-[#362c46] rounded text-xs text-white font-mono whitespace-pre outline-none"
                />
                <div className="text-[11px] text-[#aea1bf]">Live Preview:</div>
                <pre className="p-3 bg-[#100e19] border border-[#362c46] rounded text-[10px] leading-tight text-[#4ec9b0] whitespace-pre overflow-x-auto">
                  {asciiLoading}
                </pre>
              </div>
            </div>
          </div>
        )}

        {section === "logs" && (
          <div className="space-y-4">
            <div className="bg-[#171421] border border-[#362c46] rounded p-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs text-[#aea1bf] mb-1">Project</label>
                <select
                  value={logSlug}
                  onChange={(e) => {
                    stopLiveLogs();
                    const slug = e.target.value;
                    setLogSlug(slug);
                    const proj = projects.find((p) => p.slug === slug);
                    setLogService(proj?.services[0]?.name || "");
                    setLogLines([]);
                  }}
                  className="px-2.5 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#aea1bf] mb-1">Service</label>
                <select
                  value={logService}
                  onChange={(e) => {
                    stopLiveLogs();
                    setLogService(e.target.value);
                    setLogLines([]);
                  }}
                  className="px-2.5 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                >
                  {(selectedLogProject?.services || []).map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.log_source?.type || "file"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#aea1bf] mb-1">Lines (N)</label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={logLinesCount}
                  onChange={(e) => setLogLinesCount(Math.max(1, Number(e.target.value)))}
                  className="w-24 px-2.5 py-1.5 bg-[#100e19] border border-[#362c46] rounded text-xs text-white outline-none"
                />
              </div>

              <button
                onClick={fetchLogsOnce}
                disabled={logLoading || !logSlug || !logService}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#7651ae] hover:bg-[#8963c4] disabled:opacity-50 text-white text-xs font-semibold rounded"
              >
                <Terminal className="w-3.5 h-3.5" />
                {logLoading ? "Fetching..." : "Fetch logs"}
              </button>

              <label className="flex items-center gap-2 text-xs text-[#d7cee3] cursor-pointer ml-auto">
                <input
                  type="checkbox"
                  checked={liveMode}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setShowLiveModal(true);
                    } else {
                      stopLiveLogs();
                    }
                  }}
                />
                Live log mode
              </label>
            </div>

            {logError && (
              <div className="text-xs text-[#f48771] bg-[#5a1d1d]/30 p-2.5 rounded">{logError}</div>
            )}

            <pre
              ref={logContainerRef}
              className="h-[420px] overflow-auto p-4 bg-[#100e19] border border-[#362c46] rounded text-xs text-[#d7cee3] font-mono whitespace-pre-wrap"
            >
              {logLines.length > 0
                ? logLines.join("\n")
                : "No logs fetched yet. Click 'Fetch logs' or enable Live log mode."}
            </pre>
          </div>
        )}
      </div>

      {/* Delete confirmation modal */}
      {deleteConfirmSlug && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div className="max-w-sm w-full bg-[#171421] border border-[#362c46] rounded p-5 space-y-4">
            <div className="text-sm font-semibold text-white">Delete Project?</div>
            <p className="text-xs text-[#d7cee3]">
              Are you sure you want to delete <code className="text-[#f48771]">{deleteConfirmSlug}</code>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteConfirmSlug(null)}
                className="px-3 py-1.5 text-xs bg-[#362c46] text-[#d7cee3] rounded"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteProject}
                className="px-3 py-1.5 text-xs bg-[#c72e0f] hover:bg-[#e03e1a] text-white font-semibold rounded"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <LiveLogModal
        open={showLiveModal}
        onCancel={() => setShowLiveModal(false)}
        onContinue={() => {
          setShowLiveModal(false);
          startLiveLogs();
        }}
      />

      <LiveLogModal
        open={showTunnelLiveModal}
        onCancel={() => setShowTunnelLiveModal(false)}
        onContinue={() => {
          setShowTunnelLiveModal(false);
          startTunnelLiveLogs();
        }}
      />
    </div>
  );
};
