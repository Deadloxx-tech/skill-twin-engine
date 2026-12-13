import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Plus, Search, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface AnalysisSummary {
  _id: string;
  targetRole: string;
  mode: string;
  matchScore: number;
  missingSkills: Array<{ skill: string }>;
  createdAt: string;
}

export function HistoryPage() {
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async (cursor?: string, search = '') => {
    const params = new URLSearchParams({ limit: '15' });
    if (cursor) params.set('cursor', cursor);
    if (search.trim()) params.set('q', search.trim());

    const res = await apiRequest<{
      analyses: AnalysisSummary[];
      nextCursor: string | null;
      hasMore: boolean;
    }>(`/studio/analyses?${params.toString()}`);

    setAnalyses((prev) => (cursor ? [...prev, ...res.analyses] : res.analyses));
    setNextCursor(res.nextCursor);
    setHasMore(res.hasMore);
  }, []);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => {
      loadHistory(undefined, query).finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(timer);
  }, [query, loadHistory]);

  const handleDelete = async (id: string) => {
    await apiRequest(`/studio/analyses/${id}`, { method: 'DELETE' });
    setAnalyses((prev) => prev.filter((a) => a._id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Archive</p>
          <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Saved Roadmaps</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Review previous role readiness reports and track score improvements.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search role..."
              className="pl-9 pr-3.5 py-1.5 rounded-full text-xs spark-input"
            />
          </div>
          <Link
            to="/studio/analyze"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </Link>
        </div>
      </div>

      <div className="spark-card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[var(--text-muted)]">Loading history...</div>
        ) : analyses.length === 0 ? (
          <div className="p-12 text-center text-sm text-[var(--text-muted)]">No matching analyses found.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--bg-elevated)] text-[11px] font-mono text-[var(--text-muted)] uppercase">
              <tr>
                <th className="px-6 py-3 font-medium">Target Role</th>
                <th className="px-6 py-3 font-medium">Mode</th>
                <th className="px-6 py-3 font-medium">Match Score</th>
                <th className="px-6 py-3 font-medium">Gaps</th>
                <th className="px-6 py-3 font-medium">Date</th>
                <th className="px-6 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {analyses.map((a) => (
                <tr key={a._id} className="hover:bg-[var(--bg-elevated)]/60">
                  <td className="px-6 py-4 font-medium">{a.targetRole}</td>
                  <td className="px-6 py-4 text-xs font-mono uppercase text-[var(--text-muted)]">{a.mode}</td>
                  <td className="px-6 py-4 font-mono font-semibold">{a.matchScore}%</td>
                  <td className="px-6 py-4 text-xs text-[var(--text-secondary)]">
                    {a.missingSkills.length} missing
                  </td>
                  <td className="px-6 py-4 text-xs text-[var(--text-muted)] font-mono">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right space-x-3">
                    <Link
                      to={`/studio/analyses/${a._id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                    >
                      View <ArrowUpRight className="h-3 w-3" />
                    </Link>
                    <button
                      onClick={() => void handleDelete(a._id)}
                      className="text-[var(--text-muted)] hover:text-red-400 inline-flex align-middle cursor-pointer"
                      title="Delete analysis"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {hasMore && nextCursor && (
          <div className="p-4 border-t border-[var(--border-hairline)] text-center">
            <button
              onClick={() => void loadHistory(nextCursor, query)}
              className="px-4 py-1.5 text-xs font-medium spark-pill-ghost cursor-pointer"
            >
              Load older records
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
