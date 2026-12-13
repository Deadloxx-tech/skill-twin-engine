import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Cpu, Database, Layers, Radio, ShieldCheck, Terminal } from 'lucide-react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { apiRequest } from '../lib/api';

interface PublicStats {
  rolesCount: number;
  challengesCount: number;
  marketJobsCount: number;
}

export function AboutPage() {
  const [stats, setStats] = useState<PublicStats>({ rolesCount: 30, challengesCount: 15, marketJobsCount: 25 });

  useEffect(() => {
    apiRequest<PublicStats>('/public/stats')
      .then((res) => setStats(res))
      .catch(() => {});
  }, []);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SiteHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-16 space-y-20">
        {/* Intro */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">
              About Skill-Twin 2.0
            </div>
            <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.03em] leading-[1.06]">
              Where career proof meets autonomous practice.
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-2xl">
              Most career tools give static resume tips or isolated coding puzzles that never talk to each other.
              Skill-Twin builds a living digital twin of your engineering profile, benchmarks it against live hiring
              demand, and guides you through verified sandboxes with Anthropic-inspired AI agents.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/studio/agents" className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold spark-pill-primary">
                Explore Agentic Studio
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link to="/aim" className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium spark-pill-ghost">
                Read Our AI Manifesto
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[24px] overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              <img
                src="/images/role-collab.jpg"
                alt="Engineers collaborating inside a modern workspace"
                className="w-full h-72 object-cover"
              />
              <div className="p-5 grid grid-cols-3 gap-4 border-t border-[var(--border-hairline)]">
                <div>
                  <div className="text-2xl font-mono font-semibold">{stats.rolesCount}+</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Role Benchmarks</div>
                </div>
                <div>
                  <div className="text-2xl font-mono font-semibold">{stats.challengesCount}+</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Arena Drills</div>
                </div>
                <div>
                  <div className="text-2xl font-mono font-semibold">{stats.marketJobsCount}+</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Live Jobs Synced</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Architecture Pillars */}
        <section className="space-y-8 border-t border-[var(--border-hairline)] pt-14">
          <div className="max-w-2xl space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Architecture</div>
            <h2 className="text-3xl font-medium tracking-[-0.02em]">Built for 50,000+ concurrent builders.</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: Layers,
                title: 'Dual-Workspace Design',
                desc: 'Career Studio audits resumes, GitHub proof, and gap roadmaps; Practice Arena delivers HackerRank-style SQL and code sandboxes.',
              },
              {
                icon: Radio,
                title: 'Redis + Socket.IO Real-Time Pulse',
                desc: 'Upstash REST Redis handles sliding-window rate limits and demand rankings while Redis Pub/Sub broadcasts live market jobs.',
              },
              {
                icon: Cpu,
                title: 'Anthropic-Pattern Agentic AI',
                desc: 'Orchestrator-Workers fan out profile, market, and drill tools in parallel and validate every answer through an Evaluator-Optimizer gate.',
              },
              {
                icon: ShieldCheck,
                title: 'Zero-Trust Auth & RBAC',
                desc: 'Argon2id hashing, in-memory short-lived JWTs, HttpOnly refresh token rotation with reuse detection, and role-gated Admin controls.',
              },
              {
                icon: Terminal,
                title: 'Isolated Code Execution',
                desc: 'In-memory SQLite engine runs complex queries offline instantly alongside isolated JS & multi-language sandbox evaluation.',
              },
              {
                icon: Database,
                title: 'Clustered MERN Backbone',
                desc: 'TypeScript + Express clustered across worker processes with Mongoose schema indexing, Zod validation, and audit logging.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="spark-card p-6 space-y-3">
                  <div className="h-9 w-9 rounded-xl bg-[var(--bg-sage)] border border-[var(--border-hairline)] flex items-center justify-center">
                    <Icon className="h-4 w-4 text-[var(--accent-sage)]" />
                  </div>
                  <h3 className="text-base font-semibold">{item.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
