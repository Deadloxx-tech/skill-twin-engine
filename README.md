<div align="center">

# Skill-Twin 2.0

**Agentic AI Career Operating System · Practice Arena · Real-Time Market Pulse**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![MERN Stack](https://img.shields.io/badge/Stack-MongoDB%20%7C%20Express%20%7C%20React%20%7C%20Node-141514?style=flat-square)](https://expressjs.com/)
[![Redis + Socket.IO](https://img.shields.io/badge/Realtime-Upstash%20Redis%20%2B%20Socket.IO-DC382D?style=flat-square&logo=redis&logoColor=white)](https://upstash.com/)
[![Agentic AI](https://img.shields.io/badge/AI-Anthropic%20Agent%20Patterns-3d5a3c?style=flat-square)](docs/AGENTIC_AI_ARCHITECTURE.md)
[![Live on Vercel](https://img.shields.io/badge/Live%20App-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://skill-twin-engine.vercel.app)
[![Backend on Railway](https://img.shields.io/badge/API-Railway-0B0D0E?style=flat-square&logo=railway&logoColor=white)](https://skill-twin-2-production-bcdc233a.up.railway.app/api/v1/health)

*A dual-workspace engineering platform uniting Skill-Twin resume/GitHub diagnostics, HackerRank-style isolated coding sandboxes, live Redis-backed job demand streams, Anthropic-inspired Orchestrator-Workers AI agents, and a full Admin Operations & Payments Console.*

**[🚀 Live Website (Vercel)](https://skill-twin-engine.vercel.app)** · **[⚡ Full-Stack & API (Railway)](https://skill-twin-2-production-bcdc233a.up.railway.app)** · **[Quick Start](#-quick-start)** · **[All Pages](#-live-pages--routes)** · **[API & Tech Docs](docs/TECH_STACK_AND_APIS.md)**

</div>

---

## 🌐 Live Deployment & Links

| Service | URL | Purpose |
| :--- | :--- | :--- |
| **Live Website (Vercel Edge)** | https://skill-twin-engine.vercel.app | React 19 + Vite frontend with `/api/v1/*` proxied to Railway |
| **Full-Stack & API (Railway)** | https://skill-twin-2-production-bcdc233a.up.railway.app | Clustered Node.js + Express + Socket.IO WebSocket backend & SPA |
| **API Health Check** | https://skill-twin-2-production-bcdc233a.up.railway.app/api/v1/health | Live server status (`200 OK`) |

---

## 🗺 Live Pages & Routes

### Public & Brand Pages
- **Home / Landing:** https://skill-twin-engine.vercel.app/
- **About Skill-Twin:** https://skill-twin-engine.vercel.app/about
- **Our Aim & Agentic AI Architecture:** https://skill-twin-engine.vercel.app/aim
- **Plans & Pro Checkout:** https://skill-twin-engine.vercel.app/pricing
- **FAQs:** https://skill-twin-engine.vercel.app/faqs
- **Contact & Support Desk:** https://skill-twin-engine.vercel.app/contact
- **Sign In / Sign Up:** https://skill-twin-engine.vercel.app/login · https://skill-twin-engine.vercel.app/register

### Career Studio, Agentic AI & Practice Arena *(Authenticated)*
- **Studio Overview:** https://skill-twin-engine.vercel.app/studio
- **Resume & GitHub Skill Analyzer:** https://skill-twin-engine.vercel.app/studio/analyze
- **Agentic AI Lab (Anthropic Patterns):** https://skill-twin-engine.vercel.app/studio/agents
- **Live Job Market Pulse:** https://skill-twin-engine.vercel.app/studio/market
- **Saved Roadmaps & History:** https://skill-twin-engine.vercel.app/studio/history
- **Profile & Billing Invoices:** https://skill-twin-engine.vercel.app/studio/profile
- **Practice Arena (10 Tech Tracks):** https://skill-twin-engine.vercel.app/arena
- **AI Mock Interviews (Koda):** https://skill-twin-engine.vercel.app/arena/interviews

### Dedicated Admin Command Portal *(Admin Role Required)*
- **Executive Overview:** https://skill-twin-engine.vercel.app/admin
- **Weekly / Monthly / Yearly Reports (CSV):** https://skill-twin-engine.vercel.app/admin/reports
- **Job Postings & Automated Tasks:** https://skill-twin-engine.vercel.app/admin/jobs
- **Automated Interview System & Transcripts:** https://skill-twin-engine.vercel.app/admin/interviews
- **User Directory & Activity Records:** https://skill-twin-engine.vercel.app/admin/users
- **Payments, Grants & Refunds Ledger:** https://skill-twin-engine.vercel.app/admin/payments
- **Support Tickets & Arena Challenges:** https://skill-twin-engine.vercel.app/admin/governance
- **Platform Settings & Security Audit Log:** https://skill-twin-engine.vercel.app/admin/settings

---

## ✨ Core Modules

| Workspace / Route | Description |
| :--- | :--- |
| **Landing & Editorial Pages** (`/`, `/about`, `/aim`, `/pricing`, `/faqs`, `/contact`) | Minimalist SparkDesign Obsidian Dark & Alabaster Light themes, 3D hero lift visual, live role showcases, searchable FAQs, transparent Pro checkout, and MongoDB-backed Contact ticketing. |
| **Career Studio** (`/studio/*`) | Magic-byte PDF/TXT resume parsing, GitHub skill proof sync, gap benchmarking against role datasets, and hour-budgeted study roadmaps. |
| **Agentic AI Lab & Copilot Drawer** (`/studio/agents`) | Anthropic-pattern **Intent Router → Orchestrator-Workers → Evaluator-Optimizer** AI assistant with live tool execution traces and reusable work automation blueprints. |
| **Live Market Pulse** (`/studio/market`) | Real-time Socket.IO stream backed by Upstash Redis Sorted Sets (`ZINCRBY` demand leaderboard) and multi-source remote job sync. |
| **Practice Arena** (`/arena/*`) | 10 technical tracks (`SQL`, `JavaScript`, `Python`, `Algorithms`, `System Design`, etc.), split-pane Monaco IDE, isolated in-memory SQLite (`sql.js`) + code sandbox, Koda Socratic hints, and AI Mock Interviews. |
| **Admin Operations Console** (`/admin`) | Role-gated RBAC dashboard controlling Users, Roles, Pro/Team Payments & Refunds ledger, Contact Support tickets, Arena challenge CRUD, Global Platform Settings, and Security Audit Logs. |

---

## 🏗 Architecture

```mermaid
flowchart LR
  User["Browser (React 19 + Vite + Tailwind)"] -->|HTTPS / WSS| ViteProxy["Vite Dev / Reverse Proxy"]
  ViteProxy -->|REST + WS| Cluster["Node.js Load Balancer (4 Cluster Workers · :5050)"]
  Cluster --> Mongo[("MongoDB\nUsers, Analyses, Challenges,\nPayments, AgentRuns, Audits")]
  Cluster --> Upstash[("Upstash REST Redis\nSliding Rate Limits &\nTop Skill Demand ZSET")]
  Cluster <--> RedisPubSub[("Redis TLS Pub/Sub\nSocket.IO Adapter")]
  Cluster --> ExternalAPIs["External APIs\nGemini · GitHub · Remotive\nArbeitnow · The Muse · Piston"]
```

---

## 🤖 Anthropic-Pattern Agentic AI

Skill-Twin implements the workflow principles from Anthropic's **Building Effective Agents** rather than fragile single-prompt chat wrappers:

1. **Intent Routing & Pattern Selection:** Classifies user objectives (`career_audit`, `market_intel`, `skill_sprint`, `work_automation`, `interview_prep`) and selects the optimal execution topology.
2. **Orchestrator-Workers Fan-Out:** Dispatches parallel read-scoped workers against live data (`inspect_user_twin_profile`, `search_live_market_jobs`, `recommend_arena_drills`, `get_role_benchmark`, `build_automation_blueprint`).
3. **Evaluator-Optimizer Quality Gate:** Grades every synthesized plan across **Specificity**, **Grounding**, **Actionability**, and **Conciseness** (`0–100`) and executes automatic refinement if below threshold (`< 82`).
4. **Resilient Dual-Mode Execution:** Uses Gemini (`gemini-2.0-flash` / `gemini-1.5-flash`) when `GEMINI_API_KEY` is configured and seamlessly falls back to the grounded Deterministic Orchestrator so workflows always succeed.

Read full details in [docs/AGENTIC_AI_ARCHITECTURE.md](docs/AGENTIC_AI_ARCHITECTURE.md).

---

## 🔐 Security & 50k-User Scalability

- **Authentication:** Argon2id password hashing, short-lived in-memory JWT access tokens (zero `localStorage` exposure), and rotating `HttpOnly` refresh cookies with **token-family reuse detection**.
- **Defense in Depth:** Helmet CSP headers, strict Zod schema validation (`.strict()`), NoSQL injection key sanitization, HPP protection, 15-minute failed-login lockout, and magic-byte PDF verification (`file-type`).
- **Rate Limiting & Horizontal Scaling:** `node:cluster` multi-worker primary load balancer + Upstash Redis sliding-window limiters (`api`, `auth`, `upload`, `codeRun`, `ai`) + Redis Socket.IO Pub/Sub adapter.

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** `>= 20`
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/skill_twin`) or MongoDB Atlas URI
- **Redis / Upstash** (optional in dev; falls back cleanly to in-memory/local rate-limiting if omitted)

### 1. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment
Copy `server/.env.example` to `server/.env` and set secrets:
```bash
cp server/.env.example server/.env
```
Important keys in `server/.env`:
- `MONGODB_URI` (`mongodb://127.0.0.1:27017/skill_twin`)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (32+ chars each)
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `REDIS_URL` (optional for distributed cache/WebSockets)
- `GEMINI_API_KEY` (optional for Gemini LLM synthesis; deterministic orchestrator runs when omitted)

### 3. Seed Database (Roles, Arena Challenges, Jobs, Admin & Sample Payments)
```bash
npm run seed
```

### 4. Start Client + Clustered Backend Together
```bash
npm start
```
- **Frontend:** `http://localhost:5175`
- **Backend Load Balancer (4 Workers):** `http://127.0.0.1:5050`
- **Health Check:** `http://127.0.0.1:5050/api/v1/health`

---

## 👤 Demo Accounts (Seeded via `npm run seed`)

| Role | Email | Password | Plan |
| :--- | :--- | :--- | :--- |
| **Platform Admin** | `admin@skilltwin.dev` | `AdminTwin#2026` | `team` |
| **Pro Member** | `maya.pro@skilltwin.dev` | `MayaPro#2026` | `pro` |
| **Free Member** | `rohan.dev@skilltwin.dev` | `RohanDev#2026` | `free` |

---

## 📜 Monorepo Scripts

| Command | Description |
| :--- | :--- |
| `npm start` | Starts Vite client (`5175`) + 4-worker Node cluster (`5050`) concurrently |
| `npm run seed` | Seeds roles, syllabus modules, Arena challenges, live jobs, admin, sample payments & tickets |
| `npm run build` | Compiles TypeScript server (`dist/`) and production Vite client bundle (`client/dist/`) |
| `npm test` | Runs all backend Node integration & security test suites |
| `npm --prefix server run typecheck` | Verifies server TypeScript types (`tsc --noEmit`) |

---

## 📁 Project Structure

```text
skill-twin-engine/
├── client/                     # React 19 + TypeScript + Vite + Tailwind CSS + Vercel Analytics
│   ├── public/images/          # Editorial cabin & 3D motivation artwork
│   └── src/
│       ├── components/         # BrandLogo, SiteChrome, AgentCopilotDrawer, ThemeToggle
│       ├── context/            # AuthContext (in-memory JWT), ThemeContext (Obsidian/Alabaster)
│       ├── hooks/              # useMarketSocket (Socket.IO client)
│       ├── layouts/            # AdminLayout, StudioLayout, ArenaLayout
│       └── pages/              # Landing, About, Aim, FAQs, Contact, Pricing, Studio, Arena, Admin
├── server/                     # Node.js + Express + TypeScript + Cluster Load Balancer
│   ├── src/
│   │   ├── config/             # env (Zod), db (Mongoose), redis (Upstash REST + ioredis Pub/Sub)
│   │   ├── lib/                # Upstash Redis + Ratelimit helpers
│   │   ├── middleware/         # auth (JWT + RBAC), validate (Zod), rateLimit, errorHandler
│   │   ├── models/             # User, Analysis, Challenge, MarketJob, Payment, ContactMessage, AgentWorkflowRun, PlatformSetting, AuditLog
│   │   ├── routes/             # auth, public, billing, agent, admin, studio, market, arena
│   │   ├── services/           # agenticEngine, kodaAgent, matchingEngine, sandboxRunner, marketService, pdfParser, githubSync
│   │   └── sockets/            # Socket.IO server + Redis adapter
│   └── tests/                  # Automated integration & security test suites
├── docs/                       # Detailed technical documentation (.md)
└── data/                       # Processed job role & syllabus CSV datasets
```

---

## 📚 Documentation Index

- **[Tech Stack & Complete API Reference](docs/TECH_STACK_AND_APIS.md)** — Full list of frameworks, databases, external APIs, and every internal REST/WebSocket route.
- **[Agentic AI Engineering Architecture](docs/AGENTIC_AI_ARCHITECTURE.md)** — Deep dive into Anthropic's agent patterns and Skill-Twin's Orchestrator + Evaluator pipeline.
- **[Admin Operations, Billing & Scaling Guide](docs/ADMIN_AND_OPERATIONS.md)** — RBAC permissions, payment ledger management, platform settings, and production deployment guide.
- **[AWS Production Deployment Guide](docs/AWS_DEPLOYMENT.md)** — Step-by-step playbook for AWS EC2 (Nginx + SSL) and AWS App Runner / ECS Fargate (`Dockerfile`).
- **[Render Deployment Guide](docs/RENDER_DEPLOYMENT.md)** — One-click Render Blueprint (`render.yaml`) setup for instant live HTTPS hosting.
- **[Vercel Frontend Guide](docs/VERCEL_DEPLOYMENT.md)** — Deploy `client/` on Vercel Edge CDN connected to your hosted Node/Socket.IO backend.
