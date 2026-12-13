import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Code2, Cpu, Database, Layers, Sparkles, Terminal } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface ArenaOverview {
  arenaPoints: number;
  solvedCount: number;
  activePractice: Array<{
    slug: string;
    label: string;
    progressPercent: number;
    solvedChallenges: number;
    totalChallenges: number;
  }>;
  domains: Array<{
    slug: string;
    label: string;
    description: string;
    totalChallenges: number;
    solvedChallenges: number;
    progressPercent: number;
  }>;
  mockInterviewCards: Array<{
    track: string;
    title: string;
    duration: string;
    description: string;
  }>;
  recommendedPrepKit: {
    title: string;
    missingFocus: string[];
    challengeCount: number;
    mockInterviews: number;
  };
}

const DOMAIN_ICONS: Record<string, React.ReactNode> = {
  sql: <Database className="h-4 w-4 text-[var(--accent-sage)]" />,
  python: <Terminal className="h-4 w-4 text-[var(--accent-sage)]" />,
  javascript: <Code2 className="h-4 w-4 text-[var(--accent-sage)]" />,
  algorithms: <Cpu className="h-4 w-4 text-[var(--accent-sage)]" />,
  'data-structures': <Layers className="h-4 w-4 text-[var(--accent-sage)]" />,
  react: <Code2 className="h-4 w-4 text-[var(--accent-sage)]" />,
  'system-design': <Layers className="h-4 w-4 text-[var(--accent-sage)]" />,
  ai: <Sparkles className="h-4 w-4 text-[var(--accent-sage)]" />,
};

const TONES = ['bg-[var(--bg-sage)]', 'bg-[var(--bg-taupe)]', 'bg-[var(--bg-slate)]', 'bg-[var(--bg-sage)]'];

export function ArenaHomePage() {
  const navigate = useNavigate();
  const [data, setData] = useState<ArenaOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingTrack, setStartingTrack] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ArenaOverview>('/arena/overview')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const handleStartInterview = async (track: string) => {
    setStartingTrack(track);
    try {
      const res = await apiRequest<{ session: { _id: string } }>('/arena/interviews', {
        method: 'POST',
        body: JSON.stringify({ track }),
      });
      navigate(`/arena/interviews?session=${res.session._id}`);
    } finally {
      setStartingTrack(null);
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto px-6 py-16 text-sm text-[var(--text-muted)]">Loading Arena...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 pb-20 space-y-12">
      {/* AI-Powered Mock Interviews */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.03em]">AI-Powered Mock Interviews</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-[var(--bg-sage)] border border-[var(--border-hairline)]">
                Koda AI
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              Practice timed technical conversations with instant 3-axis rubric scoring.
            </p>
          </div>
          <Link to="/arena/interviews" className="text-xs font-medium inline-flex items-center gap-1 hover:underline">
            View sessions <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(data?.mockInterviewCards || []).map((card, i) => (
            <div
              key={card.track}
              className={`spark-card p-6 flex flex-col justify-between ${TONES[i % TONES.length]}`}
            >
              <div>
                <h3 className="text-lg font-medium tracking-[-0.02em]">{card.title}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">{card.description}</p>
              </div>
              <div className="mt-6 pt-4 border-t border-[var(--border-hairline)] flex items-center justify-between">
                <span className="text-[11px] font-mono text-[var(--text-muted)]">{card.duration}</span>
                <button
                  onClick={() => void handleStartInterview(card.track)}
                  disabled={startingTrack === card.track}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
                >
                  {startingTrack === card.track ? 'Starting...' : 'Try now'}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Continue Practicing */}
      <section>
        <h2 className="text-sm font-semibold mb-3">Continue Practicing</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(data?.activePractice || []).map((item) => (
            <Link
              key={item.slug}
              to={`/arena/domains/${item.slug}`}
              className="spark-card p-4 hover:bg-[var(--bg-elevated)]/70 block"
            >
              <div className="flex items-center gap-2 mb-3">
                {DOMAIN_ICONS[item.slug] || <Code2 className="h-4 w-4 text-[var(--accent-sage)]" />}
                <span className="text-sm font-semibold">{item.label}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent-sage)] rounded-full"
                    style={{ width: `${Math.max(4, item.progressPercent)}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-[var(--text-muted)]">{item.progressPercent}%</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Personalized Prep Kit */}
      {data?.recommendedPrepKit && (
        <section>
          <h2 className="text-sm font-semibold mb-3">Role Prep Kit</h2>
          <div className="spark-card p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 bg-[var(--bg-sage)]">
            <div>
              <h3 className="text-xl font-medium tracking-[-0.02em]">{data.recommendedPrepKit.title}</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                {data.recommendedPrepKit.challengeCount} Practice Challenges · {data.recommendedPrepKit.mockInterviews}{' '}
                Mock Interviews · Synced with your Skill-Twin profile
              </p>
              {data.recommendedPrepKit.missingFocus.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {data.recommendedPrepKit.missingFocus.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-medium"
                    >
                      Focus: {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <Link
              to="/arena/domains/sql"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold spark-pill-primary shrink-0"
            >
              Start Preparation
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      )}

      {/* Practice Skills Grid */}
      <section>
        <h2 className="text-sm font-semibold mb-3">Practice Skills</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(data?.domains || []).map((d) => (
            <Link
              key={d.slug}
              to={`/arena/domains/${d.slug}`}
              className="spark-card p-4 flex items-center justify-between hover:bg-[var(--bg-elevated)]/70"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-center">
                  {DOMAIN_ICONS[d.slug] || <Code2 className="h-4 w-4 text-[var(--accent-sage)]" />}
                </div>
                <div>
                  <div className="text-sm font-semibold">{d.label}</div>
                  <div className="text-[11px] text-[var(--text-muted)] font-mono">
                    {d.solvedChallenges}/{d.totalChallenges} solved
                  </div>
                </div>
              </div>
              <ArrowUpRight className="h-4 w-4 text-[var(--text-muted)]" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
