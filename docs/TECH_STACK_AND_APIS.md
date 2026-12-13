# Tech Stack & Complete API Reference

This document catalogs every technology, database collection, external integration, and internal REST / WebSocket endpoint powering **Skill-Twin 2.0**.

---

## 1. Technology Stack Matrix

### Frontend (`client/`)
| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **React** | `^19.0.0` | Component UI architecture & hooks |
| **TypeScript** | `~5.7.2` | End-to-end static type safety |
| **Vite** | `^6.1.0` | Fast HMR dev server (`:5175`) + production bundling + `/api` & `/socket.io` proxy |
| **Tailwind CSS** | `^3.4.17` | Responsive utility styling + CSS custom property theming (Obsidian Dark & Alabaster Light) |
| **React Router DOM** | `^7.1.5` | Nested workspace routing (`/studio`, `/arena`, `/admin`, public routes) |
| **Monaco Editor (`@monaco-editor/react`)** | `^4.7.0` | Split-pane coding & SQL IDE inside Practice Arena |
| **Socket.IO Client** | `^4.8.1` | Real-time live market feed & skill demand updates |
| **Lucide React** | `^0.474.0` | Minimalist editorial iconography |

### Backend (`server/`)
| Technology | Version | Purpose |
| :--- | :--- | :--- |
| **Node.js (`node:cluster`)** | `20+` | Multi-worker primary load balancer spawning 4 HTTP/WS workers on `:5050` |
| **Express** | `^4.21.2` | Modular REST API routing & middleware pipeline |
| **MongoDB + Mongoose** | `^8.10.0` | Primary document datastore with compound & TTL indexes |
| **Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`)** | `^1.41.1` | Distributed sliding-window rate limits + `ZSET` top skill demand rankings |
| **ioredis + `@socket.io/redis-adapter`** | `^5.4.2` / `^8.3.0` | Cross-worker WebSocket Pub/Sub broadcasting |
| **Argon2 (`argon2`)** | `^0.41.1` | Memory-hard Argon2id password hashing |
| **JSON Web Token (`jsonwebtoken`)** | `^9.0.2` | Stateless 15-minute access tokens + rotating refresh session cookies |
| **Zod** | `^3.24.2` | Strict request body/query/env validation |
| **Helmet, HPP, Compression, Cookie-Parser** | Latest | Security headers, HTTP parameter pollution guard, gzip, cookie parsing |
| **Nodemailer (`nodemailer`)** | `^7.x` | SMTP delivery for 6-digit OTP verification, password reset, system updates & skill-matched job digests |
| **Multer + `file-type` + `pdf-parse`** | Latest | In-memory 10MB file uploads verified by magic bytes (`%PDF`) |
| **SQL.js (`sql.js`)** | `^1.12.0` | Zero-dependency in-memory SQLite execution sandbox |

---

## 2. External APIs Integrated

| Service | Usage in Skill-Twin | Cost / Key Policy | Fallback Behavior |
| :--- | :--- | :--- | :--- |
| **Google Gemini (`generativelanguage.googleapis.com`)** | `agenticEngine.ts` synthesis + `kodaAgent.ts` hints & mock interviews (`gemini-2.0-flash` / `gemini-1.5-flash`) | Optional `GEMINI_API_KEY` | Deterministic grounded orchestrator & Socratic mentor templates |
| **GitHub REST API (`api.github.com`)** | Verifies repo ownership & extracts real code languages (`githubSync.ts`) | Public unauthenticated or optional `GITHUB_TOKEN` | Graceful warning; manual + resume skills still evaluated |
| **Remotive / Arbeitnow / The Muse APIs** | Live remote/hybrid tech job ingestion (`marketService.ts`) | Free public JSON feeds (no paid Adzuna key required) | Seeded MongoDB `MarketJob` dataset |
| **Piston API (`emkc.org/api/v2/piston/execute`)** | Remote multi-language compilation (Python/Java/C++) (`sandboxRunner.ts`) | Free public API / self-hostable `PISTON_API_URL` | Built-in local `sql.js` SQLite & isolated JS runner work offline |

---

## 3. MongoDB Collections

| Model | Purpose | Key Indexes |
| :--- | :--- | :--- |
| `User` | Accounts, Argon2 hashes, RBAC `role`, `plan`, `agentRunsUsed`, `profile` | `email` (unique), `username` (unique), `role`, `plan`, `profile.arenaPoints` |
| `RefreshToken` | Hashed refresh tokens with `familyId` reuse detection | `tokenHash` (unique), TTL `expiresAt` |
| `Resume` | Parsed resume metadata & extracted normalized skills | `userId`, `createdAt` |
| `Analysis` | Readiness match score, breakdown, verified/missing skills, roadmap | `userId`, `createdAt` |
| `RoleBenchmark` | Processed industry roles + syllabus benchmarks (`data/*.csv`) | `slug` (unique), `title` |
| `MarketJob` | Live synced job postings with extracted required skills | `externalId` (unique), `roleSlug`, `postedAt` |
| `Challenge` | Practice Arena SQL/Code challenges + hidden & sample tests | `slug` (unique), `domain`, `difficulty` |
| `Submission` | Executed user submissions, score, verdict, runtime | `userId`, `challengeId` |
| `InterviewSession` | AI Mock Interview transcripts + clarity/depth/solving rubrics | `userId`, `createdAt` |
| `AgentWorkflowRun` | Agentic AI traces (`steps[]`, `toolsUsed[]`, `evaluation`, `finalOutput`) | `userId`, `createdAt` |
| `Payment` | Pro/Team transactions (`invoiceNumber`, `transactionId`, `amountCents`, `status`) | `userId`, `status`, `createdAt` |
| `ContactMessage` | Public `/contact` inquiries & Admin reply workflow (`ticketCode`) | `ticketCode` (unique), `status` |
| `PlatformSetting` | Singleton config (`allowRegistrations`, `freeAgentRunsLimit`, pricing, banner) | `key: 'global'` (unique) |
| `AuditLog` | Security & admin events (90-day TTL) | `userId`, `action`, TTL `createdAt` |

---

## 4. Internal REST API Endpoints (`/api/v1`)

### Health & Public
- `GET /health` — Service & cluster worker liveness check
- `GET /public/stats` — Live counts (`rolesCount`, `challengesCount`, `marketJobsCount`) + public `PlatformSetting`
- `POST /public/contact` — Submit support/cohort inquiry (`ticketCode` generated)

### Authentication (`/auth`)
- `POST /auth/register` — Create user (checks `allowRegistrations`, Argon2id hash, issues JWT + HttpOnly refresh cookie + verification OTP)
- `POST /auth/login` — Authenticate with 5-attempt lockout & suspension enforcement
- `POST /auth/send-otp`, `POST /auth/verify-email`, `POST /auth/login-otp` — Nodemailer 6-digit OTP verification & passwordless sign-in
- `POST /auth/forgot-password`, `POST /auth/reset-password` — Nodemailer OTP password reset with refresh session revocation
- `PATCH /auth/email-preferences`, `POST /auth/send-job-digest-me` — Manage job/system email alerts & send immediate skill-matched job digest
- `POST /auth/refresh` — Rotate refresh token with reuse detection
- `POST /auth/logout` — Revoke refresh token & clear cookie
- `GET /auth/me` — Hydrate active user, plan, and aggregated skills

### Agentic AI (`/agent`)
- `GET /agent/blueprints` — List curated Anthropic-pattern automation blueprints
- `GET /agent/history` — User's past `AgentWorkflowRun` traces (`requireAuth`)
- `POST /agent/run` — Execute Intent Router → Parallel Workers → Synthesizer → Evaluator-Optimizer (`requireAuth`, quota enforced for free users)

### Billing & Premium (`/billing`)
- `GET /billing/plans` — Live Free / Pro / Team tiers using Admin-configured pricing
- `GET /billing/my-payments` — Authenticated user's invoice history
- `POST /billing/checkout` — Process checkout, create `Payment`, upgrade user `plan` & `planExpiresAt`
- `POST /billing/cancel` — Cancel active subscription renewal

### Career Studio & Live Market (`/studio`, `/market`)
- `PUT /studio/profile`, `POST /studio/github-sync`, `POST /studio/resumes/upload`
- `GET /studio/roles`, `POST /studio/analyses`, `GET /studio/analyses`, `GET /studio/analyses/:id`, `PATCH /studio/analyses/:id/roadmap/:itemId`, `DELETE /studio/analyses/:id`
- `GET /market/pulse`, `POST /market/sync`

### Practice Arena (`/arena`)
- `GET /arena/domains`, `GET /arena/domains/:domain`, `GET /arena/challenges/:slug`
- `POST /arena/challenges/:slug/execute`, `POST /arena/challenges/:slug/koda`
- `POST /arena/interviews/start`, `POST /arena/interviews/:id/respond`, `GET /arena/interviews`

### Admin Console (`/admin` — `requireAuth` + `requireRole('admin')`)
- `GET /admin/overview` — KPIs, revenue, MRR, active subscriptions, audit feed
- `GET /admin/reports?granularity=weekly|monthly|yearly` — Aggregated time-series statistics, top roles, Redis demand & interview averages
- `GET /admin/users`, `GET /admin/users/:id/records`, `PATCH /admin/users/:id` — Search users, inspect per-user records, change roles/plans, suspend/unsuspend
- `GET /admin/jobs`, `POST /admin/jobs`, `DELETE /admin/jobs/:id` — Publish official direct job postings & manage indexed jobs
- `GET /admin/tasks`, `PATCH /admin/tasks/:key`, `POST /admin/tasks/:key/run` — Manage & execute automated market, Redis, interview, and session cleanup tasks
- `GET /admin/interviews`, `POST /admin/interviews/:id/auto-grade`, `DELETE /admin/interviews/:id` — Candidate interview records, transcripts & automated rubric grading
- `GET /admin/interview-campaigns`, `POST /admin/interview-campaigns`, `PATCH /admin/interview-campaigns/:id`, `DELETE /admin/interview-campaigns/:id` — Automated interview tracks & templates
- `GET /admin/payments`, `POST /admin/payments/grant`, `POST /admin/payments/:id/refund`
- `GET /admin/contacts`, `PATCH /admin/contacts/:id` — Manage & reply to support tickets
- `GET /admin/challenges`, `POST /admin/challenges`, `DELETE /admin/challenges/:id` — Author or remove Arena challenges
- `GET /admin/settings`, `PUT /admin/settings` — Update pricing, AI limits, registration toggle, banner
- `GET /admin/audit-logs`, `POST /admin/market-sync`

---

## 5. WebSocket Events (Socket.IO)
- `market:subscribe` — Subscribe client socket to global or role-specific live market demand broadcasts
- `market:update` — Broadcast newly synced `MarketJob` postings and updated Redis demand rankings across all cluster workers via Redis Pub/Sub
