# Admin Operations, Premium Billing & Scaling Guide

This guide documents how platform administrators manage **Skill-Twin 2.0**, monitor subscriptions & payments, moderate support inquiries, and configure system-wide controls.

---

## 1. Role-Based Access Control (RBAC)

- User roles supported in `User.role`: `user`, `mentor`, `admin`.
- Every `/api/v1/admin/*` route enforces two middleware barriers:
  1. `requireAuth` — Validates short-lived Bearer JWT and checks `user.isActive`.
  2. `requireRole('admin')` — Rejects non-admins with `403 FORBIDDEN` and logs an `UNAUTHORIZED_ACCESS` event into `AuditLog`.
- Frontend `/admin` is wrapped in `<AdminRoute>` inside `client/src/App.tsx`.

---

## 2. Dedicated Admin Command Portal (`/admin/*`)

The Admin Portal runs inside its own dedicated `AdminLayout` (`client/src/layouts/AdminLayout.tsx`), completely separated from the user `StudioLayout` and `ArenaLayout`.

| Route | Controls & Analytics Available |
| :--- | :--- |
| **`/admin`** | Executive Command Overview: Total Revenue (USD), MRR, paid vs refunded invoices, Pro/Team conversion counts, Agentic AI volume, live jobs, open tickets, latest signups, and recent security audit logs. |
| **`/admin/reports`** | **Weekly / Monthly / Yearly Statistics & Reports:** Aggregated trend charts (`users`, `revenueUsd`, `agentRuns`, `analyses`, `interviews`, `submissions`), Top Target Roles, Redis Top Trending Skills, Plan Mix, Interview Avg Score, and 1-click **Export CSV**. |
| **`/admin/jobs`** | **Job Postings & Automated Tasks:** Publish official `Skill-Twin Direct` job postings (instantly indexed in `MarketJob` + Redis demand), delete postings, and manage/trigger the 4 automated pipelines (`job-feed-sync`, `skill-demand-recalibration`, `interview-rubric-audit`, `stale-session-cleanup`). |
| **`/admin/interviews`** | **Automated Interview System & Candidate Records:** Browse all candidate `InterviewSession` records, inspect full Q&A transcripts, run **Auto-Grade & Finalize**, export Interviews CSV, and author/toggle/delete **Automated Interview Campaigns** (`InterviewCampaign`). |
| **`/admin/users`** | **User Directory & Deep Activity Records:** Search/filter by plan, promote/demote roles (`user`/`mentor`/`admin`), switch plans (`free`/`pro`/`team`), suspend/activate accounts, inspect individual user analyses/interviews/agent runs, and **Export Users CSV**. |
| **`/admin/payments`** | **Payments & Premium Subscriptions:** Full `Payment` ledger (`invoiceNumber`, `transactionId`), **Issue Refunds**, **Manual Grant Pro/Team**, and **Export Ledger CSV**. |
| **`/admin/governance`** | **Support & Arena Content:** Reply/resolve `/contact` tickets and create/delete Practice Arena challenges. |
| **`/admin/settings`** | **Platform Controls & Security Audit Log:** Configure `allowRegistrations`, `freeAgentRunsLimit`, Pro/Team pricing, announcement banner, and inspect full `AuditLog`. |

---

## 3. Payment & Subscription Lifecycle

1. User visits `/pricing` (or `/studio/profile`) and selects **Pro** (`$14/mo`) or **Team** (`$39/mo`) in monthly or annual (`-20%`) billing.
2. `POST /api/v1/billing/checkout` computes dynamic totals from `PlatformSetting`, generates unique `TXN-ST-...` & `INV-ST-...` identifiers, saves a `Payment` document (`status: 'paid'`), sets `User.plan`, `User.planStatus = 'active'`, and `User.planExpiresAt`, and logs `PLAN_CHECKOUT` to `AuditLog`.
3. Admins can inspect or refund any paid transaction in `/admin` → **Payments & Pro**.

---

## 4. Production Deployment Recommendations (50k+ Users)

1. **Database:** MongoDB Atlas M30+ replica set with existing indexes on `email`, `userId`, `status`, and `arenaPoints`.
2. **Cache & Rate Limiting:** Upstash Global Redis (already wired via `@upstash/redis` and `@upstash/ratelimit`).
3. **App Tier:** Stateless Node.js containers behind NGINX/Cloudflare Load Balancer with sticky or Redis-PubSub WebSocket routing (`@socket.io/redis-adapter`).
4. **Static Client:** Deploy `client/dist/` to Vercel/Cloudflare Pages with `/api/*` and `/socket.io/*` proxied to the Express cluster.
