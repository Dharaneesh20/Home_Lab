# Dharaneesh20's Self Hosting

A VS Code-styled self-hosting portal that runs on a home PC (Linux or Windows) and exposes locally running projects to the internet through a single Cloudflare Quick Tunnel (`*.trycloudflare.com`), with automatic tunnel recovery and Telegram notifications.

## Prerequisites

- **Python 3.11+**
- **Node.js 20+** (to build the frontend)
- **MongoDB** running locally (`127.0.0.1:27017`)
- **cloudflared** installed and on `PATH` (or set `CLOUDFLARED_PATH` in `.env`)
- **Docker** (optional, if any project service uses `docker` as its log source)

## Setup

1. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` and set a strong `SECRET_KEY`, your `MONGODB_URI`, and optionally `GITHUB_TOKEN` (for higher GitHub API rate limits).

2. **Install backend dependencies:**
   ```bash
   python3 -m venv .venv
   # Linux/macOS:
   .venv/bin/pip install -r requirements.txt
   # Windows (PowerShell):
   # .venv\Scripts\pip install -r requirements.txt
   ```

3. **Build the React frontend:**
   ```bash
   cd frontend
   npm install
   npm run build
   cd ..
   ```

4. **Start the portal (single command):**
   ```bash
   # Linux/macOS:
   .venv/bin/python run.py
   # Windows:
   # .venv\Scripts\python.exe run.py
   ```
   The portal listens on `http://localhost:7000` (or `PORTAL_PORT` from `.env`).

5. **First-time admin setup:**
   - Open `http://localhost:7000/admin`
   - Sign in with `admin` / `admin`
   - You will be forced to change the username and password. **The Cloudflare tunnel will not start until this is done.**
   - Once updated, the tunnel starts automatically. Configure your Telegram BotFather token and Chat ID under **Telegram** to receive tunnel URL notifications.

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

1. Open **Task Scheduler** -> **Create Task...**
2. **General**: Name it `Dharaneesh20 Portal`, check **Run whether user is logged on or not** (or **Run only when user is logged on**).
3. **Triggers**: **New...** -> Begin the task: **At startup** (or **At log on**).
4. **Actions**: **New...** -> Action: **Start a program**
   - **Program/script**: `C:\path\to\Home_Lab\.venv\Scripts\python.exe`
   - **Add arguments**: `run.py`
   - **Start in**: `C:\path\to\Home_Lab`
5. **Settings**: Uncheck "Stop the task if it runs longer than 3 days" and check "If the task fails, restart every 1 minute".

---

## Configuring Base Paths for `/p/<slug>/`

Because Cloudflare Quick Tunnels provide a single hostname, each project is mounted at `/p/<slug>/`. Configure your apps as follows (replace `<slug>` with your project's slug):

### Vite
In `vite.config.ts`:
```ts
export default defineConfig({
  base: "/p/<slug>/",
});
```

### React Router
In your router setup:
```tsx
<BrowserRouter basename="/p/<slug>">
  <App />
</BrowserRouter>
```

### FastAPI
If `strip_prefix` is **enabled** (recommended):
```python
app = FastAPI(root_path="/p/<slug>")
```
Or read `X-Forwarded-Prefix` dynamically via middleware/proxy headers (`uvicorn --proxy-headers`).

### Flask
Use Werkzeug's `ProxyFix` or set `APPLICATION_ROOT`:
```python
from werkzeug.middleware.proxy_fix import ProxyFix

app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)
```

### Spring Boot
In `application.properties` (when `strip_prefix` is **disabled** or forwarding prefix):
```properties
server.servlet.context-path=/p/<slug>
server.forward-headers-strategy=framework
```

### Express
Mount your router under `/p/<slug>` (if `strip_prefix` is **disabled**) or trust proxy headers (if `strip_prefix` is **enabled**):
```js
app.set("trust proxy", true);
// If strip_prefix is false:
app.use("/p/<slug>", router);
```

---

## Running Tests

```bash
.venv/bin/pytest tests/ -v
```
