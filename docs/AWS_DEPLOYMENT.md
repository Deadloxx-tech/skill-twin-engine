# Deploying Skill-Twin 2.0 to AWS

Skill-Twin supports **two clean AWS production paths** depending on whether you want a simple single-VM server (**EC2 + Nginx**) or a zero-SSH managed container (**App Runner / ECS Fargate**).

---

## Prerequisites (Both Paths)

1. **Managed MongoDB (MongoDB Atlas — Free M0 or M10+):**
   - Create a cluster in the same AWS region you choose (e.g., `ap-south-1` Mumbai or `us-east-1` N. Virginia).
   - Add Network Access IP whitelist (your EC2 Elastic IP, or `0.0.0.0/0` with strong credentials for App Runner/ECS).
   - Copy your connection string as `MONGODB_URI`.
2. **Upstash Redis (Already configured):**
   - Reuse your `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and `REDIS_URL` (`rediss://...` TLS URI for Socket.IO Pub/Sub).
3. **Production Environment Variables (`server/.env`):**
   ```env
   NODE_ENV=production
   PORT=5050
   MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/skill_twin?retryWrites=true&w=majority
   REDIS_URL=rediss://default:<token>@<host>.upstash.io:6379
   UPSTASH_REDIS_REST_URL=https://<host>.upstash.io
   UPSTASH_REDIS_REST_TOKEN=<token>
   CORS_ORIGIN=https://yourdomain.com,https://www.yourdomain.com
   JWT_ACCESS_SECRET=<generate-64-char-hex>
   JWT_REFRESH_SECRET=<generate-64-char-hex>
   JWT_ACCESS_EXPIRES_IN=15m
   JWT_REFRESH_EXPIRES_DAYS=7
   GEMINI_API_KEY=<optional>
   GITHUB_TOKEN=<optional>
   SERVE_CLIENT=false
   COOKIE_SECURE=auto
   ```
   > **Note on HTTP testing before adding SSL:** If you test on `http://<EC2-PUBLIC-IP>` before configuring HTTPS, temporarily set `COOKIE_SECURE=false` and `CORS_ORIGIN=http://<EC2-PUBLIC-IP>`, then switch `COOKIE_SECURE=true` as soon as HTTPS is active.

---

## Option 1: AWS EC2 + Nginx + SSL (Lowest Cost & Easiest Control)

### 1. Launch EC2 Instance
- **AMI:** Ubuntu Server 24.04 LTS (`x86_64`)
- **Instance Type:** `t3.small` (2 vCPU, 2 GB RAM — comfortable for 4 Node cluster workers + Vite builds)
- **Security Group Inbound Rules:**
  - `SSH (22)` from My IP
  - `HTTP (80)` from `0.0.0.0/0`
  - `HTTPS (443)` from `0.0.0.0/0`

### 2. Upload & Run Bootstrap Script
SSH into your instance (`ssh -i key.pem ubuntu@<EC2-IP>`):
```bash
sudo mkdir -p /opt/skill-twin && sudo chown ubuntu:ubuntu /opt/skill-twin
git clone <YOUR_GITHUB_REPO_URL> /opt/skill-twin
cd /opt/skill-twin

# Create server/.env with your production MongoDB Atlas & Upstash secrets
nano server/.env

# Run automated Ubuntu + Node 22 + Nginx + systemd setup
chmod +x deploy/ec2-setup.sh
./deploy/ec2-setup.sh

# Seed initial roles, challenges, jobs, admin & sample payments
cd /opt/skill-twin && npm run seed
```

### 3. Enable Free HTTPS (Domain + Let's Encrypt)
Point your domain's DNS `A` record to the EC2 Public IP, then run:
```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```
Update `CORS_ORIGIN=https://yourdomain.com,https://www.yourdomain.com` and `COOKIE_SECURE=true` in `server/.env`, then restart:
```bash
sudo systemctl restart skill-twin
```

---

## Option 2: AWS App Runner (Direct from GitHub via `apprunner.yaml` — Zero Docker Required)

The root [`apprunner.yaml`](../apprunner.yaml) is pre-configured for **Node.js 22 (`nodejs22`)** on port `8080` with `SERVE_CLIENT=true`, so **one AWS App Runner service** builds and serves both the React SPA and the clustered Express + Socket.IO API over HTTPS automatically.

### Click-by-Click AWS App Runner Console Steps
1. **Push your code to GitHub** (including `apprunner.yaml`, `package.json`, `client/`, `server/`, `data/`).
2. Open **AWS Console → AWS App Runner → Create service**.
3. **Source & deployment:**
   - Repository type: **Source code repository**
   - Connect your **GitHub** account → pick your repository & branch (`main`).
   - Deployment trigger: **Automatic** (or Manual).
4. **Build settings:**
   - Choose **Use a configuration file** (App Runner automatically reads `apprunner.yaml` from the repo root).
5. **Service settings:**
   - Service name: `skill-twin`
   - Virtual CPU & memory: **1 vCPU / 2 GB** (recommended for React/Vite + TypeScript build)
   - Port: **`8080`** (matches `apprunner.yaml`)
   - **Environment variables** (add these in the AWS Console):
     - `MONGODB_URI` = your MongoDB Atlas URI (`mongodb+srv://...`)
     - `UPSTASH_REDIS_REST_URL` = your Upstash REST URL
     - `UPSTASH_REDIS_REST_TOKEN` = your Upstash REST token
     - `REDIS_URL` = your Upstash TLS `rediss://...` URI
     - `JWT_ACCESS_SECRET` = random 64-char secret
     - `JWT_REFRESH_SECRET` = random 64-char secret
     - `GEMINI_API_KEY` = optional Gemini API key
     - `GITHUB_TOKEN` = optional GitHub token
6. **Health check:**
   - Protocol: **HTTP**
   - Path: **`/api/v1/health`**
7. Click **Create & deploy**. AWS gives you a live HTTPS domain like `https://xxxxxxxx.ap-south-1.awsapprunner.com`.
8. **Seed your MongoDB Atlas database once** from your local machine:
   ```bash
   # In server/.env temporarily or inline in terminal:
   MONGODB_URI="mongodb+srv://..." npm run seed
   ```

### Alternative: AWS App Runner / ECS via Container (`Dockerfile`)
If you prefer pushing a container image with Docker + AWS CLI:
1. Create an **ECR Repository** (`skill-twin`) in AWS Console → ECR.
2. Build & push:
   ```bash
   aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com
   docker build -t skill-twin .
   docker tag skill-twin:latest <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/skill-twin:latest
   docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/skill-twin:latest
   ```
3. In App Runner, select **Container registry (Amazon ECR)**, port `5050`, health check `/api/v1/health`, and add the same environment variables above.

---

## Post-Deploy Verification Checklist
- `GET https://yourdomain.com/api/v1/health` returns `{"ok":true}`
- Register/Login works and `Set-Cookie: st_refresh` persists across page refresh
- Admin login (`admin@skilltwin.dev`) lands on `/admin` and loads `/admin/reports?granularity=monthly`
- Socket.IO connects cleanly (`/socket.io/?EIO=4&transport=polling`)
