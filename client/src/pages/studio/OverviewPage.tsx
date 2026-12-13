import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Compass, Radio, Sparkles, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMarketSocket } from '../../hooks/useMarketSocket';
import { apiRequest } from '../../lib/api';

interface OverviewResponse {
  profile: {
    fullName: string;
    targetRole: string;
    weeklyHours: number;
    arenaPoints: number;
    arenaSolvedSlugs: string[];
  };
  allSkills: string[];
  skillStats: Record<string, number>;
  latestAnalysis: {
    _id: string;
    targetRole: string;
    matchScore: number;
    missingSkills: Array<{ skill: string; priority: string; arenaDomain?: string }>;
    createdAt: string;
  } | null;
  recentAnalyses: Array<{
    _id: string;
    targetRole: string;
    mode: string;
    matchScore: number;
    createdAt: string;
  }>;
}

function ReadinessRing({ score }: { score: number | null }) {
  const val = score ?? 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (val / 100) * circumference;

  return (
    <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          className="text-black/10 dark:text-white/10"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={score === null ? circumference : offset}
          className="text-[var(--accent-sage)] transition-all duration-700"
        />
      </svg>
      <div className="absolute text-center">
        <span className="text-xl font-medium font-mono">{score !== null ? `${score}%` : '--'}</span>
      </div>
    </div>
  );
}

export function OverviewPage() {
  const { user } = useAuth();
  const { pulse, connected } = useMarketSocket('all');
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<OverviewResponse>('/studio/overview')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="py-20 text-center text-sm text-[var(--text-muted)]">Loading your workspace...</div>;
  }

  const latest = data?.latestAnalysis ?? null;
  const maxStat = Math.max(1, ...Object.values(data?.skillStats || { a: 1 }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Overview</p>
          <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">
            {data?.profile.fullName || user?.username}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Target: <span className="font-medium text-[var(--text-primary)]">{data?.profile.targetRole}</span> ·{' '}
            <span className="font-mono">{data?.profile.weeklyHours}h/wk</span> study pace
          </p>
        </div>

        <Link
          to="/arena"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold spark-pill-primary w-fit"
        >
          <Compass className="h-3.5 w-3.5" />
          Open Practice Arena
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Bento Row 1 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="spark-card p-6 flex items-center gap-5 bg-[var(--bg-sage)]">
          <ReadinessRing score={latest?.matchScore ?? null} />
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Role Readiness</p>
            <p className="text-sm font-semibold mt-1 truncate">{latest ? latest.targetRole : 'No benchmark yet'}</p>
            <Link
              to={latest ? `/studio/analyses/${latest._id}` : '/studio/analyze'}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-primary)] hover:underline mt-2"
            >
              {latest ? 'Inspect report' : 'Run first analysis'} <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="spark-card p-6 flex flex-col justify-between bg-[var(--bg-taupe)]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              Skill Twin Size
            </span>
            <Link to="/studio/profile" className="text-xs font-medium hover:underline">
              Edit skills
            </Link>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-medium font-mono">{data?.allSkills.length ?? 0}</span>
            <span className="text-xs text-[var(--text-secondary)] ml-2">verified & claimed</span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-2">Synced across resumes, GitHub & Arena</p>
        </div>

        <div className="spark-card p-6 flex flex-col justify-between bg-[var(--bg-slate)]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              Arena Points
            </span>
            <Link to="/arena/interviews" className="text-xs font-medium hover:underline">
              Mock interviews
            </Link>
          </div>
          <div className="mt-3">
            <span className="text-3xl font-medium font-mono">{data?.profile.arenaPoints ?? 0}</span>
            <span className="text-xs text-[var(--text-secondary)] ml-2">pts</span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-2">
            {data?.profile.arenaSolvedSlugs?.length ?? 0} challenges solved
          </p>
        </div>
      </div>

      {/* Bento Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <div className="spark-card p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-semibold">Capability Footprint</h2>
              <span className="text-xs font-mono text-[var(--text-muted)]">{data?.allSkills.length ?? 0} skills</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3.5">
              {Object.entries(data?.skillStats || {}).map(([cat, count]) => (
                <div key={cat}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium text-[var(--text-secondary)]">{cat}</span>
                    <span className="font-mono text-[var(--text-muted)]">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-sage)] rounded-full transition-all duration-300"
                      style={{ width: `${Math.round((count / maxStat) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {data?.allSkills.length ? (
              <div className="mt-6 pt-5 border-t border-[var(--border-hairline)] flex flex-wrap gap-1.5">
                {data.allSkills.map((skill) => (
                  <span
                    key={skill}
                    className="px-2.5 py-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <div className="mt-6 pt-5 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                No skills indexed yet.{' '}
                <Link to="/studio/analyze" className="underline text-[var(--text-primary)]">
                  Upload a resume or link GitHub
                </Link>
                .
              </div>
            )}
          </div>

          <div className="spark-card overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent Benchmarks</h2>
              <Link to="/studio/history" className="text-xs font-medium text-[var(--text-secondary)] hover:underline">
                View archive
              </Link>
            </div>
            {data?.recentAnalyses.length ? (
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--bg-elevated)] text-[11px] text-[var(--text-muted)] uppercase font-mono">
                  <tr>
                    <th className="px-6 py-3 font-medium">Role</th>
                    <th className="px-6 py-3 font-medium">Mode</th>
                    <th className="px-6 py-3 font-medium">Readiness</th>
                    <th className="px-6 py-3 font-medium text-right">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {data.recentAnalyses.slice(0, 5).map((item) => (
                    <tr key={item._id} className="hover:bg-[var(--bg-elevated)]/60">
                      <td className="px-6 py-3.5 font-medium">{item.targetRole}</td>
                      <td className="px-6 py-3.5 text-xs text-[var(--text-muted)] uppercase font-mono">{item.mode}</td>
                      <td className="px-6 py-3.5 font-mono font-semibold">{item.matchScore}%</td>
                      <td className="px-6 py-3.5 text-right">
                        <Link
                          to={`/studio/analyses/${item._id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                        >
                          Open <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-8 text-center text-xs text-[var(--text-muted)]">No role benchmarks run yet.</div>
            )}
          </div>
        </div>

        {/* Market Pulse + Practice Shortcuts */}
        <div className="space-y-5">
          <div className="spark-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--accent-sage)]" />
                <h2 className="text-sm font-semibold">Market Pulse</h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
                <Radio className="h-3 w-3 text-emerald-500" />
                {connected ? 'Live' : 'Sync'}
              </span>
            </div>

            <div className="space-y-2.5">
              {(pulse?.trendingSkills || []).slice(0, 7).map((item) => (
                <div key={item.skill} className="flex items-center justify-between text-xs py-1">
                  <span className="font-medium">{item.skill}</span>
                  <span className="font-mono text-[var(--text-muted)]">{item.count}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--border-hairline)]">
              <Link to="/studio/market" className="inline-flex items-center gap-1 text-xs font-medium hover:underline">
                Explore split job feed <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {latest && latest.missingSkills.length > 0 && (
            <div className="spark-card p-6 bg-[var(--bg-sage)]">
              <div className="flex items-center gap-2 font-semibold text-sm mb-2">
                <Sparkles className="h-4 w-4" />
                Priority Arena Practice
              </div>
              <p className="text-xs text-[var(--text-secondary)] mb-4">
                Recommended tracks from <span className="font-medium text-[var(--text-primary)]">{latest.targetRole}</span>:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {latest.missingSkills.slice(0, 5).map((m) => (
                  <Link
                    key={m.skill}
                    to={m.arenaDomain ? `/arena/domains/${m.arenaDomain}` : '/arena'}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-medium hover:opacity-80"
                  >
                    {m.skill}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
