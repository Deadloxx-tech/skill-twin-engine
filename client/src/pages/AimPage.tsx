import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  GitBranch,
  Layers,
  ShieldAlert,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';

const AGENT_PATTERNS = [
  {
    id: 'orchestrator',
    title: 'Orchestrator-Workers',
    badge: 'Complex Synthesis',
    summary:
      'A central orchestrator decomposes open-ended goals dynamically, invokes specialized parallel workers, and merges verified outputs.',
    whenToUse: 'Use when subtasks cannot be hardcoded upfront—like auditing a resume alongside live job feeds and coding tracks simultaneously.',
    diagram: ['Goal Input', 'Intent Router', 'Parallel Workers (Profile · Market · Arena)', 'Unified Action Plan'],
  },
  {
    id: 'evaluator',
    title: 'Evaluator-Optimizer Loop',
    badge: 'Quality Assurance',
    summary:
      'One pass generates a structured draft; an independent evaluator scores specificity, grounding, and actionability against explicit rubrics.',
    whenToUse: 'Use when first-draft LLM answers risk being vague—forcing self-critique and concrete refinement before showing the user.',
    diagram: ['Generator Draft', 'Rubric Grader (0–100)', 'Threshold < 82? Refine', 'Verified Output'],
  },
  {
    id: 'chaining',
    title: 'Prompt Chaining & Gates',
    badge: 'Deterministic Ops',
    summary:
      'Breaks a workflow into sequential checkpoints with programmatic schema validation between each step so errors never compound silently.',
    whenToUse: 'Use for structured automations like weekly sprint planning, resume skill extraction, and billing/reporting workflows.',
    diagram: ['Step 1: Parse', 'Zod Gate', 'Step 2: Map Skills', 'Step 3: Persist & Emit'],
  },
  {
    id: 'tools',
    title: 'Atomic Tool Use & Guardrails',
    badge: 'Safe Autonomy',
    summary:
      'Professionals give agents narrow, descriptive, idempotent tools and feed structured errors back so the agent self-corrects safely.',
    whenToUse: 'Always: never hand an agent raw SQL/shell access when typed domain tools and rate-limited boundaries suffice.',
    diagram: ['Strict Tool Schema', 'Read-Scoped Execution', 'Error Recovery', 'Audit Logged'],
  },
];

export function AimPage() {
  const [selectedPattern, setSelectedPattern] = useState(AGENT_PATTERNS[0].id);
  const active = AGENT_PATTERNS.find((p) => p.id === selectedPattern) || AGENT_PATTERNS[0];

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SiteHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-16 space-y-20">
        {/* Hero Manifesto */}
        <section className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-[11px] font-mono uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
            Our Aim & Agentic AI Architecture
          </div>
          <h1 className="text-4xl sm:text-6xl font-medium tracking-[-0.03em] leading-[1.05]">
            Agents that verify, reason, and automate real work.
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            Our aim is simple: eliminate career guesswork and fragile "single-prompt chatbots." Inspired by Anthropic’s
            engineering guidance on <strong>Building Effective Agents</strong>, Skill-Twin treats AI as composable workflows
            backed by real databases, deterministic tools, and transparent quality gates.
          </p>
        </section>

        {/* Interactive Pattern Explorer */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                How Professionals Engineer Effective Agents
              </div>
              <h2 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] mt-1">
                Core production patterns running inside Skill-Twin
              </h2>
            </div>
            <Link to="/studio/agents" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary self-start">
              Try Live Agent Studio
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-2.5">
              {AGENT_PATTERNS.map((item) => {
                const isSelected = item.id === selectedPattern;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedPattern(item.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--bg-sage)] border-[var(--accent-sage)]/50'
                        : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{item.title}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                        {item.badge}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1.5 line-clamp-2">{item.summary}</p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 spark-card p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-sage)]">
                  <Workflow className="h-4 w-4" />
                  <span>{active.badge} Pattern</span>
                </div>
                <h3 className="text-2xl font-medium tracking-[-0.02em]">{active.title}</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{active.summary}</p>

                <div className="p-4 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    When Professionals Choose This
                  </div>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">{active.whenToUse}</p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Execution Flow
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {active.diagram.map((step, idx) => (
                    <div
                      key={step}
                      className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs font-medium"
                    >
                      <div className="text-[10px] font-mono text-[var(--text-muted)] mb-1">0{idx + 1}</div>
                      <div>{step}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Best Practices for Work Automations */}
        <section className="border-t border-[var(--border-hairline)] pt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Bot,
              title: 'Simplicity Before Frameworks',
              body: 'Composable TypeScript functions with typed Zod schemas outperform bloated black-box agent wrappers in latency, cost, and debuggability.',
            },
            {
              icon: GitBranch,
              title: 'Transparent Trace Logs',
              body: 'Every agent run inside Skill-Twin records each route, worker duration, tool output, and evaluator score so humans can audit every decision.',
            },
            {
              icon: ShieldAlert,
              title: 'Human-in-the-Loop & Evals',
              body: 'Bounded retries, Upstash rate-limiters, and automated rubric evals prevent infinite tool loops and keep work automations production-safe.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="spark-card p-6 space-y-3">
                <Icon className="h-5 w-5 text-[var(--accent-sage)]" />
                <h3 className="text-base font-semibold">{card.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{card.body}</p>
                <div className="pt-1 flex items-center gap-1.5 text-[11px] font-mono text-[var(--accent-sage)]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Enforced in Skill-Twin Engine
                </div>
              </div>
            );
          })}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
