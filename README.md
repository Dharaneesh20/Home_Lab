<p align="center">
  <img src="./docs/homelab-logo.png" alt="HOMELAB." width="520" />
</p>

# Dharaneesh20's Self Hosting (Home Lab)

A self-hosted developer portal built for **student developers** and builders who want to showcase and demo their locally running full-stack projects to recruiters, teammates, and professors **without paying for cloud hosting**.

Run your projects on your own laptop or home PC, expose all of them through **one** free Cloudflare Quick Tunnel (`*.trycloudflare.com`), and present them in a modern portfolio where visitors can inspect your architecture, view your GitHub stats & commit graphs, and click **Test Live** to interact with your running apps.

---

## Frontends

This repository includes **two frontends** sharing the same FastAPI + MongoDB backend:

### 1. New Frontend — `frontend_new_2/` *(Active & Default)*
- **Stack**: Next.js 14 (App Router), React 18, `lucide-react`, `react-markdown`.
- **Design Language**: Editorial brutalist palette (`#f5f2ec` paper, `#0a0a0a` ink, `#ff4d1f` orange) with `Clash Display`, `Satoshi`, and `IBM Plex Mono`.
- **Highlights**:
  - **Terminal Boot Screen** (`ascii_loading`) that fades out once the portal API responds.
  - **Animated `HOMELAB.` Hero Wordmark** with staggered character entrance and fluid scroll-exit dispersion.
  - **Live Projects Showcase**: 2-column showcase grid (`<= 2` projects) or **auto-rotating carousel** (`> 2` projects, accelerates with page scroll & steers with mouse) with always-visible `/p/<slug>/` live iframe previews.
  - **GitHub Telemetry Bento (`#activity`)**: Total Stars, Public Repos, PRs, Followers, Commits, Total Contributions, Longest/Current Streaks, 52-week contribution heatmap with hover tooltips, **Last updated** timestamp, and a **rolling GitHub icon**.
  - **Sticky `HOW IT ROUTES.` Flowchart (`#architecture`)**: Pinned scrollytelling pipeline tracing traffic from Internet → Cloudflare → Single Tunnel → Path Proxy → Host Machine → Live Apps.
  - **Precision Navigation**: Fluid right-edge **Ruler Scrollbar**, bottom-left **Section Scroll Index**, interactive **Workstation CLI** (`help`, `ls`, `status`, `github`, `open`, `live`, `goto`, `Tab` autocomplete, history), and portrait-mobile optimization with a bottom floating dock.
  - **Hidden Admin Console (`/admin`)**: Not linked on public pages for security; accessible directly at `/admin`.

### 2. Legacy Frontend — `frontend/` *(No Longer Maintained)*
- **Stack**: React + Vite + TypeScript + Tailwind CSS (VS Code dark theme).
- **Status**: **Unmaintained.** Kept in the codebase for anyone who prefers the original VS Code-style UI.
- **How to use it instead**: Build `frontend/` (`cd frontend && npm install && npm run build`) and either stop `frontend_new_2` on port `3001` or set `NEXT_FRONTEND_URL=` (empty) in `.env`—FastAPI (`:7000`) will automatically serve `frontend/dist/`.

---

## Architecture

```text
Internet
   |
https://<random>.trycloudflare.com
   |
cloudflared (single subprocess, --protocol http2)
   |
FastAPI Portal (:7000)
   ├── /, /projects/:slug, /admin/*  ──▶  Next.js frontend_new_2 (:3001) [fallback: frontend/dist]
   ├── /api/*                        ──▶  Portal REST & WebSocket APIs (Auth, CRUD, GitHub, Tunnel, Logs)
   └── /p/:slug/*                    ──▶  Reverse Proxy (HTTP + WebSockets + SPA route isolation) -> local ports
```

---

## Why This Helps Student Developers

- **Zero cloud hosting bills**: Run FastAPI, Flask, Spring Boot, Express, Vite/React, and local AI/ML backends on your own machine and share one public link.
- **Works behind home Wi-Fi / CG-NAT**: Uses `cloudflared` Quick Tunnels over HTTP/2—no router port forwarding, static IP, or custom domain required.
- **Multi-project isolation**: Path-based reverse proxy (`/p/<slug>/`) with automatic SPA route normalization and API prefix rewriting lets multiple local apps run side-by-side.
- **Automatic recovery & Telegram alerts**: If the tunnel restarts or refreshes on your daily cron schedule, FastAPI waits for your configured wake-up delay (`5–120s`) and sends the new URL to Telegram.

---

## Prerequisites

- **Python 3.11+**
- **Node.js 20+** and **npm**
- **MongoDB** (local or Docker)
- **`cloudflared`** installed and available on `PATH` (or configured via `CLOUDFLARED_PATH` in `.env`)
- **Docker** *(optional, only needed if any service uses Docker container logs)*

---

## Step-by-Step Setup

### 1. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```env
PORTAL_PORT=7000
MONGODB_URI=mongodb://127.0.0.1:27017
MONGODB_DB=dharaneesh20_portal
SECRET_KEY=replace-with-a-long-random-secret
GITHUB_TOKEN=
CLOUDFLARED_PATH=cloudflared
NEXT_FRONTEND_URL=http://127.0.0.1:3001
```

> If your MongoDB uses authentication:
> `MONGODB_URI=mongodb://<user>:<password>@localhost:27017/<db_name>?authSource=admin`

### 2. Install backend dependencies

```bash
python3 -m venv .venv

# Linux / macOS:
.venv/bin/pip install -r requirements.txt

# Windows (PowerShell):
# .venv\Scripts\pip install -r requirements.txt
```

### 3. Build and start the new frontend (`frontend_new_2`)

```bash
cd frontend_new_2
npm install
npm run build
npm run start
```
*(Runs on `http://127.0.0.1:3001`.)*

### 4. Start the FastAPI portal (in another terminal)

```bash
# Linux / macOS:
.venv/bin/python run.py

# Windows (PowerShell):
# .venv\Scripts\python.exe run.py
```

Open `http://localhost:7000` (or `http://localhost:3001`). Cloudflare Quick Tunnel traffic enters on `:7000` and routes automatically to `frontend_new_2`.

---

## First-Time Admin Setup

1. Navigate directly to `/admin` (e.g., `http://localhost:7000/admin`).
2. Sign in with the default credentials: `admin` / `admin`.
3. **Change credentials**: You will be forced to set a new username and password. The Cloudflare Quick Tunnel stays blocked until this is done.
4. **Telegram Notifications** (`/admin/telegram`):
   - Create a bot via `@BotFather` (`/newbot`) and paste the full token (`123456789:ABCdef...`).
   - Send `/start` to your bot, enter your personal numeric Chat ID, save, and click **Send Test Message**.
5. **Tunnel & Cron Controls** (`/admin`):
   - View tunnel status, copy the public URL, restart/stop the tunnel, or inspect live `cloudflared` logs.
   - Configure **Daily Auto-Refresh Cron** (`HH:MM`) and the **5–120s post-restart wake-up delay slider** before Telegram notification.
   - Configure **GitHub Profile Auto-Sync Cron** (username, enable toggle, fetch interval in minutes, and **Fetch Now**).
6. **Add Projects** (`/admin/projects/new`):
   - Register your project metadata, Markdown `about`, GitHub repo URL, and local services (`name`, `port`, `route_prefix`, `strip_prefix`, and `file` or `docker` log source).

---

## Running on Boot

### Linux (`systemd`)

Create `/etc/systemd/system/homelab-frontend.service`:

```ini
[Unit]
Description=Home Lab Next.js Frontend
After=network.target

[Service]
Type=simple
User=ninja
WorkingDirectory=/home/ninja/Desktop/Home_Lab/frontend_new_2
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Create `/etc/systemd/system/homelab-portal.service`:

```ini
[Unit]
Description=Home Lab FastAPI Portal
After=network-online.target mongod.service homelab-frontend.service
Wants=network-online.target

[Service]
Type=simple
User=ninja
WorkingDirectory=/home/ninja/Desktop/Home_Lab
EnvironmentFile=/home/ninja/Desktop/Home_Lab/.env
ExecStart=/home/ninja/Desktop/Home_Lab/.venv/bin/python run.py
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable both:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now homelab-frontend homelab-portal
```

### Windows (Task Scheduler)

1. Open **Task Scheduler** → **Create Task...**
2. **Triggers**: **At startup**.
3. **Actions**:
   - Task 1 (`frontend_new_2`): Program `cmd.exe`, Arguments `/c npm run start`, Start in `C:\path\to\Home_Lab\frontend_new_2`
   - Task 2 (`run.py`): Program `C:\path\to\Home_Lab\.venv\Scripts\python.exe`, Arguments `run.py`, Start in `C:\path\to\Home_Lab`

---

## Configuring Base Paths for `/p/<slug>/`

The reverse proxy includes SPA route normalization and API rewriting, and you can also configure your app's base path explicitly:

- **Vite**: `base: "/p/<slug>/"` in `vite.config.ts`
- **React Router**: `<BrowserRouter basename="/p/<slug>">`
- **FastAPI**: `app = FastAPI(root_path="/p/<slug>")`
- **Flask**: `ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)`
- **Spring Boot**: `server.servlet.context-path=/p/<slug>` and `server.forward-headers-strategy=framework`
- **Express**: `app.set("trust proxy", true)` (and `app.use("/p/<slug>", router)` if `strip_prefix` is disabled)

---

## Running Tests

```bash
.venv/bin/pytest tests/ -v
```

---

## Troubleshooting

- **`DNS lookup failed for api.trycloudflare.com`**: If `systemd-resolved` (`127.0.0.53`) fails to resolve Cloudflare's API, set `1.1.1.1` / `8.8.8.8` as your DNS:
  ```bash
  sudo resolvectl dns $(ip route show default | awk '{print $5; exit}') 1.1.1.1 8.8.8.8
  ```
- **`DNS_PROBE_FINISHED_NXDOMAIN` on `*.trycloudflare.com`**: Account-less Quick Tunnels can rate-limit DNS provisioning if restarted repeatedly. Stop the tunnel in `/admin` for 5–10 minutes, then restart once.
- **Telegram `403 Forbidden`**: Ensure **Chat ID** is your personal numeric user ID (not the bot's token prefix) and that you have sent `/start` to your bot first.
