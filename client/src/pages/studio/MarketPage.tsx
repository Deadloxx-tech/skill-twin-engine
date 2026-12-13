import React, { useRef, useState } from 'react';
import { ExternalLink, Link2, Radio, RefreshCw, Search, TrendingUp } from 'lucide-react';
import { useMarketSocket } from '../../hooks/useMarketSocket';
import { apiRequest } from '../../lib/api';

const ROLE_FILTERS = [
  { slug: 'all', label: 'All Roles' },
  { slug: 'backend-engineer', label: 'Backend' },
  { slug: 'frontend-engineer', label: 'Frontend / Full Stack' },
  { slug: 'ai-ml-engineer', label: 'AI & ML' },
  { slug: 'data-analyst', label: 'Data & SQL' },
];

export function MarketPage() {
  const [roleSlug, setRoleSlug] = useState('all');
  const [query, setQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncScroll, setSyncScroll] = useState(true);
  const { pulse, connected } = useMarketSocket(roleSlug);

  const leftScrollRef = useRef<HTMLDivElement | null>(null);
  const rightScrollRef = useRef<HTMLDivElement | null>(null);
  const syncingSourceRef = useRef<'left' | 'right' | null>(null);

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      await apiRequest('/market/sync', { method: 'POST' });
    } finally {
      setSyncing(false);
    }
  };

  const handleSplitScroll = (source: 'left' | 'right') => {
    if (!syncScroll) return;
    if (syncingSourceRef.current && syncingSourceRef.current !== source) return;

    const srcEl = source === 'right' ? rightScrollRef.current : leftScrollRef.current;
    const dstEl = source === 'right' ? leftScrollRef.current : rightScrollRef.current;
    if (!srcEl || !dstEl) return;

    const srcMax = srcEl.scrollHeight - srcEl.clientHeight;
    const dstMax = dstEl.scrollHeight - dstEl.clientHeight;
    if (srcMax <= 0 || dstMax <= 0) return;

    syncingSourceRef.current = source;
    const ratio = srcEl.scrollTop / srcMax;
    dstEl.scrollTop = ratio * dstMax;
    requestAnimationFrame(() => {
      syncingSourceRef.current = null;
    });
  };

  const filteredJobs = (pulse?.latestJobs || []).filter((job) => {
    if (roleSlug !== 'all' && job.roleSlug !== roleSlug) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      job.title.toLowerCase().includes(q) ||
      job.company.toLowerCase().includes(q) ||
      job.requiredSkills.some((s) => s.toLowerCase().includes(q))
    );
  });

  const maxTrend = Math.max(1, ...(pulse?.trendingSkills || []).map((t) => t.count));

  return (
    <div className="flex flex-col gap-5 lg:h-[calc(100vh-7.5rem)] lg:overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-medium tracking-[-0.03em]">Live Market Demand</h1>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
              <Radio className="h-3 w-3 text-emerald-500" />
              {connected ? 'WebSocket Live' : 'Syncing'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Click any skill on the left to filter jobs, or scroll both panes together.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSyncScroll((v) => !v)}
            className={`hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
              syncScroll
                ? 'bg-[var(--bg-sage)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Split Sync: {syncScroll ? 'On' : 'Off'}
          </button>

          <button
            onClick={handleSyncNow}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold spark-pill-ghost bg-[var(--bg-surface)] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Feeds'}
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shrink-0">
        <div className="flex flex-wrap gap-1.5">
          {ROLE_FILTERS.map((r) => (
            <button
              key={r.slug}
              onClick={() => setRoleSlug(r.slug)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                roleSlug === r.slug
                  ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by skill, title, or company..."
            className="w-full pl-9 pr-3.5 py-1.5 rounded-full text-xs spark-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1 min-h-0">
        <div className="spark-card flex flex-col min-h-0 lg:h-full overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--accent-sage)]" />
              <h2 className="text-sm font-semibold">Top In-Demand Skills</h2>
            </div>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">
              {(pulse?.trendingSkills || []).length}
            </span>
          </div>

          <div
            ref={leftScrollRef}
            onScroll={() => handleSplitScroll('left')}
            className="p-4 space-y-2 overflow-y-auto clean-scroll flex-1 min-h-0 max-h-96 lg:max-h-none"
          >
            {(pulse?.trendingSkills || []).map((item) => {
              const active = query.toLowerCase() === item.skill.toLowerCase();
              return (
                <button
                  key={item.skill}
                  type="button"
                  onClick={() => setQuery(active ? '' : item.skill)}
                  className={`w-full text-left p-2.5 rounded-xl transition-colors cursor-pointer ${
                    active ? 'bg-[var(--bg-sage)] border border-[var(--border-hairline)]' : 'hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium">{item.skill}</span>
                    <span className="font-mono text-[var(--text-muted)]">{item.count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-sage)] rounded-full"
                      style={{ width: `${Math.round((item.count / maxTrend) * 100)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={rightScrollRef}
          onScroll={() => handleSplitScroll('right')}
          className="lg:col-span-2 space-y-3 lg:h-full lg:overflow-y-auto clean-scroll lg:pr-1.5 min-h-0"
        >
          {filteredJobs.map((job) => (
            <a
              key={job._id}
              href={job.url}
              target="_blank"
              rel="noreferrer"
              className="block spark-card p-5 hover:bg-[var(--bg-elevated)]/60 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold flex items-center gap-1.5">
                    {job.title}
                    <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {job.company} · {job.location} {job.salaryRange ? `· ${job.salaryRange}` : ''}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)] shrink-0">
                  {job.platform}
                </span>
              </div>

              {job.descriptionSnippet && (
                <p className="text-xs text-[var(--text-secondary)] mt-2.5 line-clamp-2">{job.descriptionSnippet}</p>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {job.requiredSkills.map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-0.5 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-[11px] font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </a>
          ))}

          {filteredJobs.length === 0 && (
            <div className="spark-card p-10 text-center text-sm text-[var(--text-muted)]">
              No job postings matched your current filter.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
