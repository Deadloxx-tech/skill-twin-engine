# Deploying Skill-Twin 2.0 on Render

Skill-Twin includes a ready-to-deploy [`render.yaml`](../render.yaml) **Render Blueprint** configured so one Web Service serves both the React SPA (`client/dist`) and the Express + Socket.IO backend (`server/dist`).

---

## Step 1: Prepare Cloud MongoDB & Upstash Redis
1. **MongoDB Atlas (Free M0):** Create a cluster, allow network access (`0.0.0.0/0` for Render dynamic egress IPs), and copy your `MONGODB_URI` (`mongodb+srv://...`).
2. **Upstash Redis:** Copy your `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and `REDIS_URL` (`rediss://...`).

---

## Step 2: Deploy via Render Blueprint (Recommended — 2 Minutes)
1. Open **[dashboard.render.com](https://dashboard.render.com/)** and sign in with GitHub.
2. Click **New +** → **Blueprint**.
3. Select repository **`Deadloxx-tech/skill-twin-engine`** (`main` branch).
4. Render reads `render.yaml` automatically (`buildCommand`, `startCommand`, `healthCheckPath: /api/v1/health`, `CLUSTER_WORKERS=1`, `SERVE_CLIENT=true`, and auto-generated JWT secrets).
5. Enter the prompted environment variables:
   - `MONGODB_URI` = your MongoDB Atlas URI
   - `UPSTASH_REDIS_REST_URL` = your Upstash REST URL
   - `UPSTASH_REDIS_REST_TOKEN` = your Upstash REST token
   - `REDIS_URL` = your Upstash TLS `rediss://...` URI
   - `GEMINI_API_KEY` = *(optional — deterministic orchestrator works without it)*
   - `GITHUB_TOKEN` = *(optional)*
6. Click **Apply** to deploy! Your live HTTPS site will appear at `https://skill-twin-2.onrender.com` (or your assigned `*.onrender.com` URL).

---

## Step 3: Seed Your MongoDB Atlas Database (One-Time)
From your local machine (or Render Shell on paid plans), seed roles, challenges, jobs, and the Admin account once against your Atlas URI:
```powershell
$env:MONGODB_URI="mongodb+srv://<your-atlas-uri>"; npm run seed
```
Demo Admin account created by `seed`:
- **Email:** `admin@skilltwin.dev`
- **Password:** `AdminTwin#2026`

---

## Manual Render Web Service (If Not Using Blueprint)
- **Runtime:** `Node`
- **Build Command:** `npm --prefix server ci --include=dev && npm --prefix client ci --include=dev && npm --prefix server run build && npm --prefix client run build`
- **Start Command:** `npm run start:prod`
- **Health Check Path:** `/api/v1/health`
- **Important Env Vars:** `NODE_ENV=production`, `SERVE_CLIENT=true`, `COOKIE_SECURE=true`, `CLUSTER_WORKERS=1` (fits cleanly inside Render Free 512 MB RAM).
