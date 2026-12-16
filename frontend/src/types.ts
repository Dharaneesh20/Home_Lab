export interface LogSource {
  type: "file" | "docker";
  target: string;
}

export interface ProjectService {
  name: string;
  port: number;
  route_prefix: string;
  strip_prefix: boolean;
  log_source: LogSource;
  is_live?: boolean;
}

export interface Project {
  name: string;
  slug: string;
  short_description: string;
  about: string;
  problem_statement: string;
  tech_stack: string[];
  repo_url: string;
  services: ProjectService[];
  is_live?: boolean;
}

export interface HomeResponse {
  ascii_home: string;
  ascii_loading: string;
  projects: Project[];
  live_count: number;
  total_count: number;
  tunnel_status?: string;
}

export interface GitHubCommit {
  sha: string;
  short_sha: string;
  message: string;
  author: string;
  date: string;
  parents: string[];
  branches?: string[];
}

export interface GitHubContributor {
  login: string;
  avatar_url: string;
  html_url: string;
  contributions: number;
}

export interface GitHubData {
  repo: string;
  commits: GitHubCommit[];
  contributors: GitHubContributor[];
  fetched_at: string | null;
  stale: boolean;
  error?: string | null;
}

export interface AdminAuthMe {
  authenticated: boolean;
  username: string;
  must_change_password: boolean;
}

export interface AdminSettings {
  has_telegram_token: boolean;
  telegram_token_masked: string;
  telegram_chat_id: string;
  ascii_home: string;
  ascii_loading: string;
  tunnel_cron_enabled: boolean;
  tunnel_cron_time: string;
  tunnel_notify_delay_seconds: number;
}

export interface TunnelStatus {
  status: "stopped" | "starting" | "running" | "error" | "blocked";
  url: string | null;
  uptime_seconds: number;
  last_error: string | null;
  restart_count: number;
  queued_notifications: number;
}
