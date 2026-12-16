import type {
  AdminAuthMe,
  AdminSettings,
  GitHubData,
  HomeResponse,
  Project,
  TunnelStatus,
} from "./types";

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  getHome: () => request<HomeResponse>("/api/public/home"),
  getProject: (slug: string) => request<Project>(`/api/public/projects/${encodeURIComponent(slug)}`),
  getProjectGitHub: (slug: string) =>
    request<GitHubData>(`/api/public/projects/${encodeURIComponent(slug)}/github`),

  // Auth
  adminMe: () => request<AdminAuthMe>("/api/admin/auth/me"),
  adminLogin: (username: string, password: string) =>
    request<AdminAuthMe>("/api/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  adminLogout: () => request<{ ok: boolean }>("/api/admin/auth/logout", { method: "POST" }),
  adminChangeCredentials: (current_password: string, new_username: string, new_password: string) =>
    request<{ ok: boolean; username: string; must_change_password: boolean }>(
      "/api/admin/auth/change-credentials",
      {
        method: "POST",
        body: JSON.stringify({ current_password, new_username, new_password }),
      }
    ),

  // Projects
  adminListProjects: () => request<{ projects: Project[] }>("/api/admin/projects"),
  adminCreateProject: (project: Project) =>
    request<Project>("/api/admin/projects", {
      method: "POST",
      body: JSON.stringify(project),
    }),
  adminUpdateProject: (slug: string, project: Project) =>
    request<Project>(`/api/admin/projects/${encodeURIComponent(slug)}`, {
      method: "PUT",
      body: JSON.stringify(project),
    }),
  adminDeleteProject: (slug: string) =>
    request<{ ok: boolean }>(`/api/admin/projects/${encodeURIComponent(slug)}`, {
      method: "DELETE",
    }),

  // Settings
  adminGetSettings: () => request<AdminSettings>("/api/admin/settings"),
  adminUpdateSettings: (data: {
    telegram_bot_token?: string;
    telegram_chat_id?: string;
    ascii_home?: string;
    ascii_loading?: string;
    tunnel_cron_enabled?: boolean;
    tunnel_cron_time?: string;
    tunnel_notify_delay_seconds?: number;
  }) =>
    request<AdminSettings>("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  adminTestTelegram: () =>
    request<{ ok: boolean; detail?: string }>("/api/admin/telegram/test", { method: "POST" }),

  // Tunnel
  adminGetTunnel: () => request<TunnelStatus>("/api/admin/tunnel"),
  adminRestartTunnel: () => request<TunnelStatus>("/api/admin/tunnel/restart", { method: "POST" }),
  adminStopTunnel: () => request<TunnelStatus>("/api/admin/tunnel/stop", { method: "POST" }),
  adminFetchTunnelLogs: (lines: number) =>
    request<{ lines: string[] }>(`/api/admin/tunnel/logs?lines=${lines}`),

  // Logs
  adminFetchLogs: (slug: string, serviceName: string, lines: number) =>
    request<{ lines: string[]; source_type: string; target: string }>(
      `/api/admin/logs/${encodeURIComponent(slug)}/${encodeURIComponent(serviceName)}?lines=${lines}`
    ),
};
