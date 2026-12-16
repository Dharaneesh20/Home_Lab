# Dharaneesh20's Self Hosting

A self-hosted developer portal built for **student developers** and builders who want to showcase and demo their local full-stack projects to recruiters, teammates, and professors **without paying for cloud servers**.

Run your projects on your own laptop or home PC, expose all of them through **one** free Cloudflare Quick Tunnel (`*.trycloudflare.com`), and present them in a **VS Code-themed** portfolio where visitors can inspect your architecture, view your GitHub commit graph, and click **Test Live** to interact with your running apps.

---

## Why This Helps Student Developers

- **Zero cloud hosting bills**: Run FastAPI, Flask, Spring Boot, Express, Vite/React, and local AI/ML backends on your own machine and share one public link.
- **Recruiter-ready presentation**: Visitors see a clean VS Code-inspired workspace with project descriptions, problem statements, live/offline status, commit branch graphs, and contributor stats.
- **Works behind home Wi-Fi / CG-NAT**: Uses `cloudflared` Quick Tunnels over HTTP/2—no router port forwarding, static IP, or custom domain required.
- **Automatic recovery & Telegram alerts**: If your tunnel restarts or refreshes on a daily schedule, the portal waits for your configured wake-up delay and sends the new public URL to your Telegram.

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
   ├── /                  VS Code Catalog UI (built React + Vite app)
   ├── /projects/:slug    Project details, Markdown about, GitHub Commit Graph & Contributors
   ├── /admin             Admin panel (auth, projects, tunnel, cron, Telegram, ASCII art, logs)
   ├── /api/*             Portal REST & WebSocket APIs
   └── /p/:slug/*         Reverse proxy (HTTP + WebSockets) -> local project port(s)
```

---

## Key Features

- **VS Code Dark UI**: `#1e1e1e` editor, `#252526` explorer sidebar, `#007acc` status bar, `JetBrains Mono` font, terminal boot screen, search filter, closable tabs, and mobile drawer.
- **Multi-Service Reverse Proxy (`/p/<slug>/`)**:
  - Longest-prefix-first routing (e.g., `/p/kratos/api/*` -> backend port, `/p/kratos/*` -> frontend port).
  - Proxies all HTTP methods, query strings, file uploads, streaming responses, and WebSockets.
  - Injects path-isolation handling for SPAs so multiple projects can be tested simultaneously in separate tabs without colliding.
  - Shows a clean `"Project is currently offline"` page when a local service isn't running.
- **GitHub Commit Graph & Contributors**:
  - Server-side GitHub API integration (supports optional `GITHUB_TOKEN`, never exposed to clients).
  - Cached in MongoDB for 1 hour with automatic stale-cache fallback if rate-limited.
- **Admin Panel (`/admin`)**:
  - **Security**: Default `admin` / `admin` forces a credential change on first login (tunnel stays blocked until changed), bcrypt hashing, `HttpOnly` + `SameSite=Strict` cookies, and 15-minute lockout after 5 failed attempts.
  - **Tunnel Manager & Cron**: Start/stop/restart tunnel, live `cloudflared` logs, **daily auto-refresh cron** (e.g., `04:00`), and a **5–120s wake-up delay slider** before Telegram notification.
  - **Telegram Notifications**: Encrypted BotFather token storage, test message button, and offline retry queue.
  - **Service Logs**: On-demand tail-from-end (`N` lines) for log files or Docker containers, plus WebSocket **Live log mode** gated behind a traffic warning modal.

---

## Prerequisites

- **Python 3.11+**
- **Node.js 20+** and **npm**
- **MongoDB** (local or Docker)
- **`cloudflared`** installed and available on `PATH` (or configured via `CLOUDFLARED_PATH` in `.env`)
- **Docker** *(optional, only needed if any service uses Docker container logs)*

---

## Step-by-Step Home Lab Setup

### 1. Clone the repository

```bash
git clone <your-repo-url> Home_Lab
cd Home_Lab
```

### 2. Configure environment variables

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
```

> If your MongoDB uses authentication, use:
> `MONGODB_URI=mongodb://<user>:<password>@localhost:27017/<db_name>?authSource=admin`

### 3. Install backend dependencies

```bash
python3 -m venv .venv

# Linux / macOS:
.venv/bin/pip install -r requirements.txt

# Windows (PowerShell):
# .venv\Scripts\pip install -r requirements.txt
```

### 4. Build the frontend

```bash
cd frontend
npm install
npm run build
cd ..
```

### 5. Start the portal (single command)

```bash
# Linux / macOS:
.venv/bin/python run.py

# Windows (PowerShell):
# .venv\Scripts\python.exe run.py
```

The portal is now running at `http://localhost:7000`.

---

## First-Time Admin Setup

1. Open `http://localhost:7000/admin`.
2. Sign in with the default credentials: `admin` / `admin`.
3. **Change credentials**: You will be prompted to set a new username and password. The Cloudflare Quick Tunnel will **not** start until this step is completed.
4. **Configure Telegram (optional, recommended)**:
   - Message `@BotFather` on Telegram and run `/newbot` to get your full token (format: `123456789:ABCdef...`).
   - Open your new bot on Telegram and send `/start`.
   - Get your personal numeric Chat ID (e.g., via `@userinfobot` or `https://api.telegram.org/bot<TOKEN>/getUpdates`).
   - Enter both in `/admin` → **Telegram**, click **Save Telegram Config**, and click **Send test message**.
5. **Configure Auto-Refresh Cron (optional)**:
   - In `/admin` → **Tunnel**, enable **daily tunnel refresh**, set your preferred `HH:MM` time (e.g., `04:00`), and adjust the **5–120s wake-up delay slider** so Telegram notifies you only after the tunnel/server has woken up.
6. **Add your projects**:
   - Start your project servers locally (e.g., frontend on `5173`, API on `8000`).
   - Add the project in `/admin` → **Projects** with its slug, markdown description, GitHub repo URL, and services list.

---

## Running on Boot

### Linux (`systemd`)

Create `/etc/systemd/system/dharaneesh20-portal.service`:

```ini
[Unit]
Description=Dharaneesh20 Self Hosting Portal
After=network-online.target mongod.service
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

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now dharaneesh20-portal
```

### Windows (Task Scheduler)

1. Open **Task Scheduler** → **Create Task...**
2. **General**: Name it `Dharaneesh20 Portal` and select **Run whether user is logged on or not** (or **Run only when user is logged on**).
3. **Triggers**: **New...** → Begin the task: **At startup** (or **At log on**).
4. **Actions**: **New...** → **Start a program**:
   - **Program/script**: `C:\path\to\Home_Lab\.venv\Scripts\python.exe`
   - **Add arguments**: `run.py`
   - **Start in**: `C:\path\to\Home_Lab`
5. **Settings**: Uncheck *Stop the task if it runs longer than 3 days* and enable *If the task fails, restart every 1 minute*.

---

## Configuring Base Paths for `/p/<slug>/`

Although the portal includes a fallback and SPA path-isolation script, configuring your app's base path explicitly is the cleanest way to run under `/p/<slug>/`:

### Vite
```ts
// vite.config.ts
export default defineConfig({
  base: "/p/<slug>/",
});
```

### React Router
```tsx
<BrowserRouter basename="/p/<slug>">
  <App />
</BrowserRouter>
```

### FastAPI
```python
# When strip_prefix is enabled:
app = FastAPI(root_path="/p/<slug>")
```

### Flask
```python
from werkzeug.middleware.proxy_fix import ProxyFix

app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)
```

### Spring Boot
```properties
# application.properties (when strip_prefix is disabled)
server.servlet.context-path=/p/<slug>
server.forward-headers-strategy=framework
```

### Express
```js
app.set("trust proxy", true);
// If strip_prefix is disabled:
app.use("/p/<slug>", router);
```

---

## Running Tests

```bash
.venv/bin/pytest tests/ -v
```

---

## Troubleshooting

- **`DNS_PROBE_FINISHED_NXDOMAIN` on `*.trycloudflare.com`**: Cloudflare Quick Tunnels are account-less and can rate-limit DNS provisioning if restarted repeatedly in a few minutes. Stop the tunnel in `/admin` → **Tunnel** for 5–10 minutes, then restart it once and wait ~15–30 seconds before opening the URL.
- **Telegram `403 Forbidden: the bot can't send messages to the bot`**: Make sure **Chat ID** is your personal user/chat ID (not the numeric prefix of your BotFather token), and that you have sent `/start` to your bot first.
- **GitHub rate limits**: Set `GITHUB_TOKEN` in `.env` to raise the GitHub API rate limit from 60 to 5,000 requests/hour.
