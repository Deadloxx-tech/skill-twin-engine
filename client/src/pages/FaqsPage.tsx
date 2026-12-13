import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Plus, Search } from 'lucide-react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';

const FAQ_ITEMS = [
  {
    category: 'Agentic AI',
    q: 'How is the Skill-Twin AI Assistant different from a normal chatbot?',
    a: 'Skill-Twin uses Anthropic-inspired workflow patterns: an Intent Router classifies your request, an Orchestrator runs parallel MongoDB & Redis tools (Twin Profile, Live Job Demand, Arena Drills), and an Evaluator-Optimizer gate scores every draft before replying.',
  },
  {
    category: 'Agentic AI',
    q: 'Does the Agentic AI work even if GEMINI_API_KEY is missing or rate-limited?',
    a: 'Yes. When Gemini responds, it synthesizes using grounded tool results; if Gemini is unavailable, our deterministic Orchestrator automatically formats verified profile, Redis market, and challenge drill insights so workflows never fail.',
  },
  {
    category: 'Career Studio',
    q: 'How does Skill-Twin verify skills beyond resume buzzwords?',
    a: 'We parse uploaded PDF/TXT resumes with magic-byte validation, optionally inspect your public GitHub repositories for language/code proof, and separate verified skills from unverified claims.',
  },
  {
    category: 'Practice Arena',
    q: 'What runs SQL and coding challenges inside Practice Arena?',
    a: 'SQL runs instantly inside an isolated in-memory SQLite (sql.js) engine seeded with challenge tables. JavaScript runs in an isolated sandbox, with multi-language support via Piston execution.',
  },
  {
    category: 'Premium & Admin',
    q: 'What does Skill-Twin Pro unlock and how do Admin controls work?',
    a: 'Pro unlocks unlimited Agentic AI runs, full AI Mock Interview rubrics, and automation blueprints. Admins manage users, roles, payments, refunds, support tickets, Arena challenges, and global settings from /admin.',
  },
  {
    category: 'Security',
    q: 'How are passwords, tokens, and user data protected?',
    a: 'Passwords use Argon2id hashing, access tokens remain strictly in memory (never localStorage), refresh tokens use HttpOnly cookies with rotation reuse detection, and Upstash Redis protects auth/AI routes against abuse.',
  },
];

const CATEGORIES = ['All', 'Agentic AI', 'Career Studio', 'Practice Arena', 'Premium & Admin', 'Security'];

export function FaqsPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const filtered = FAQ_ITEMS.filter((item) => {
    const matchCat = category === 'All' || item.category === category;
    const matchQ =
      !query.trim() ||
      item.q.toLowerCase().includes(query.toLowerCase()) ||
      item.a.toLowerCase().includes(query.toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SiteHeader />

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 py-16 space-y-10">
        <div className="space-y-4">
          <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Knowledge Base</div>
          <h1 className="text-4xl sm:text-5xl font-medium tracking-[-0.03em]">Frequently asked questions.</h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-xl">
            Everything about Skill-Twin Studio, Practice Arena sandboxes, Anthropic-pattern Agentic AI, and Premium plans.
          </p>
        </div>

        {/* Search & Filter */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions (e.g. Redis, SQL, Agentic, Pro)..."
              className="w-full pl-11 pr-4 py-3 rounded-full text-sm spark-input"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors cursor-pointer ${
                  category === cat
                    ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)] border-transparent'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Accordion */}
        <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-[var(--border-hairline)]">
          {filtered.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} className="py-5">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--accent-sage)]">
                      {item.category}
                    </span>
                    <div className="text-sm sm:text-base font-medium">{item.q}</div>
                  </div>
                  <Plus className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-45' : ''}`} />
                </button>
                {isOpen && <p className="mt-3 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">{item.a}</p>}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">No matching FAQs found.</div>
          )}
        </div>

        <div className="spark-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--bg-sage)]">
          <div>
            <h2 className="text-lg font-medium">Still have a technical or enterprise question?</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Submit a ticket directly to the Skill-Twin Admin Operations desk.
            </p>
          </div>
          <Link to="/contact" className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold spark-pill-primary shrink-0">
            Contact Support <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
