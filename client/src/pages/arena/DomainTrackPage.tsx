import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight, Award, CheckCircle2, ChevronRight } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface DomainResponse {
  domain: { slug: string; label: string; description: string };
  stats: {
    domainPoints: number;
    maxDomainPoints: number;
    stars: number;
    pointsToNextStar: number;
    totalCount: number;
    solvedCount: number;
  };
  facets: { subdomains: string[] };
  challenges: Array<{
    slug: string;
    title: string;
    subdomain: string;
    skillTier: 'Basic' | 'Intermediate' | 'Advanced';
    difficulty: 'Easy' | 'Medium' | 'Hard';
    maxScore: number;
    successRate: number;
    shortDescription: string;
    solved: boolean;
  }>;
}

export function DomainTrackPage() {
  const { domain = 'sql' } = useParams<{ domain: string }>();
  const [status, setStatus] = useState('all');
  const [skillTier, setSkillTier] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [subdomain, setSubdomain] = useState('all');
  const [data, setData] = useState<DomainResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ status, skillTier, difficulty, subdomain });
    apiRequest<DomainResponse>(`/arena/domains/${domain}?${params.toString()}`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [domain, status, skillTier, difficulty, subdomain]);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[var(--border-hairline)] mb-8">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mb-1">
            <Link to="/arena" className="hover:text-[var(--text-primary)]">
              Prepare
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="text-[var(--text-primary)] font-medium">
              {data?.domain.label || domain.toUpperCase()}
            </span>
          </div>
          <h1 className="text-3xl font-medium tracking-[-0.03em]">{data?.domain.label || domain.toUpperCase()}</h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{data?.domain.description}</p>
        </div>

        {data && (
          <div className="spark-card px-4 py-3 flex items-center gap-4 min-w-[260px] bg-[var(--bg-sage)]">
            <div className="h-9 w-9 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex items-center justify-center">
              <Award className="h-4 w-4 text-amber-500" />
            </div>
            <div className="flex-1">
              <div className="text-xs font-medium">
                {data.stats.pointsToNextStar > 0
                  ? `${data.stats.pointsToNextStar} more points to get your next star`
                  : 'All track stars unlocked!'}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                Stars: {data.stats.stars}/5 · Points: {data.stats.domainPoints}/{data.stats.maxDomainPoints}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-3 space-y-3">
          {loading ? (
            <div className="py-12 text-center text-sm text-[var(--text-muted)]">Loading challenges...</div>
          ) : (data?.challenges.length || 0) === 0 ? (
            <div className="spark-card p-10 text-center text-sm text-[var(--text-muted)]">
              No challenges match the selected filters.
            </div>
          ) : (
            data?.challenges.map((ch) => (
              <div
                key={ch.slug}
                className="spark-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--bg-elevated)]/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold">{ch.title}</h3>
                    {ch.solved && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Solved
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-mono mt-1">
                    <span
                      className={
                        ch.difficulty === 'Easy'
                          ? 'text-emerald-500'
                          : ch.difficulty === 'Medium'
                            ? 'text-amber-500'
                            : 'text-red-500'
                      }
                    >
                      {ch.difficulty}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {' '}
                      · {ch.subdomain} ({ch.skillTier}) · Max Score: {ch.maxScore} · Success Rate: {ch.successRate}%
                    </span>
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-2">{ch.shortDescription}</p>
                </div>

                <Link
                  to={`/arena/solve/${ch.slug}`}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold shrink-0 ${
                    ch.solved ? 'spark-pill-ghost' : 'spark-pill-primary'
                  }`}
                >
                  {ch.solved ? 'Review' : 'Solve Challenge'}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))
          )}
        </div>

        <aside className="space-y-6 text-xs">
          <div className="spark-card p-5 space-y-5">
            <div>
              <h4 className="uppercase tracking-wider text-[var(--text-muted)] font-mono mb-2">Status</h4>
              {['all', 'unsolved', 'solved'].map((opt) => (
                <label key={opt} className="flex items-center gap-2 py-1 text-[var(--text-secondary)] cursor-pointer capitalize">
                  <input
                    type="radio"
                    name="status"
                    checked={status === opt}
                    onChange={() => setStatus(opt)}
                    className="accent-emerald-500"
                  />
                  {opt}
                </label>
              ))}
            </div>

            <div className="pt-4 border-t border-[var(--border-hairline)]">
              <h4 className="uppercase tracking-wider text-[var(--text-muted)] font-mono mb-2">Skills</h4>
              {['all', 'Basic', 'Intermediate', 'Advanced'].map((opt) => (
                <label key={opt} className="flex items-center gap-2 py-1 text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="radio"
                    name="skillTier"
                    checked={skillTier === opt}
                    onChange={() => setSkillTier(opt)}
                    className="accent-emerald-500"
                  />
                  {opt === 'all' ? 'All Tiers' : opt}
                </label>
              ))}
            </div>

            <div className="pt-4 border-t border-[var(--border-hairline)]">
              <h4 className="uppercase tracking-wider text-[var(--text-muted)] font-mono mb-2">Difficulty</h4>
              {['all', 'Easy', 'Medium', 'Hard'].map((opt) => (
                <label key={opt} className="flex items-center gap-2 py-1 text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="radio"
                    name="difficulty"
                    checked={difficulty === opt}
                    onChange={() => setDifficulty(opt)}
                    className="accent-emerald-500"
                  />
                  {opt === 'all' ? 'All Levels' : opt}
                </label>
              ))}
            </div>

            {data && data.facets.subdomains.length > 0 && (
              <div className="pt-4 border-t border-[var(--border-hairline)]">
                <h4 className="uppercase tracking-wider text-[var(--text-muted)] font-mono mb-2">Subdomains</h4>
                {['all', ...data.facets.subdomains].map((opt) => (
                  <label key={opt} className="flex items-center gap-2 py-1 text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="radio"
                      name="subdomain"
                      checked={subdomain === opt}
                      onChange={() => setSubdomain(opt)}
                      className="accent-emerald-500"
                    />
                    {opt === 'all' ? 'All Subdomains' : opt}
                  </label>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
