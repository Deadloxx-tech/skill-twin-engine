import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, CheckCircle2, Circle, Compass, ExternalLink, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface AnalysisDetail {
  _id: string;
  targetRole: string;
  mode: 'role' | 'jd';
  matchScore: number;
  breakdown: {
    coreScore: number;
    ecosystemScore: number;
    verifiedRatio: number;
  };
  evaluatedSkills: string[];
  matchedSkills: string[];
  verifiedSkills: string[];
  framingGaps: string[];
  missingSkills: Array<{
    skill: string;
    priority: 'high' | 'medium' | 'low';
    demandCount: number;
    arenaDomain?: string;
  }>;
  roadmap: Array<{
    id: string;
    skill: string;
    phase: number;
    estimatedHours: number;
    intensity: string;
    courseTitle: string;
    courseUrl: string;
    projectPrompt: string;
    arenaDomain?: string;
    completed: boolean;
  }>;
  createdAt: string;
}

export function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const [analysis, setAnalysis] = useState<AnalysisDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    apiRequest<{ analysis: AnalysisDetail }>(`/studio/analyses/${id}`)
      .then((res) => setAnalysis(res.analysis))
      .finally(() => setLoading(false));
  }, [id]);

  const toggleRoadmapItem = async (itemId: string, nextVal: boolean) => {
    if (!analysis) return;
    const res = await apiRequest<{ analysis: AnalysisDetail }>(
      `/studio/analyses/${analysis._id}/roadmap/${itemId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ completed: nextVal }),
      }
    );
    setAnalysis(res.analysis);
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-[var(--text-muted)]">Loading readiness report...</div>;
  }

  if (!analysis) {
    return <div className="py-16 text-center text-sm text-[var(--text-muted)]">Report not found.</div>;
  }

  const completedCount = analysis.roadmap.filter((r) => r.completed).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/studio"
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Overview
          </Link>
          <h1 className="text-3xl font-medium tracking-[-0.03em]">{analysis.targetRole}</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1 font-mono">
            Mode: {analysis.mode.toUpperCase()} · {new Date(analysis.createdAt).toLocaleDateString()}
          </p>
        </div>

        <Link
          to="/arena"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold spark-pill-primary w-fit"
        >
          <Compass className="h-3.5 w-3.5" />
          Practice Missing Skills
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-5">
          <div className="spark-card p-6 bg-[var(--bg-sage)]">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              Overall Role Readiness
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-5xl font-medium font-mono">{analysis.matchScore}%</span>
            </div>

            <div className="mt-5 space-y-2.5 pt-4 border-t border-[var(--border-hairline)] text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Weighted Core Match</span>
                <span className="font-mono font-semibold">{analysis.breakdown.coreScore}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Skill Breadth</span>
                <span className="font-mono font-semibold">{analysis.breakdown.ecosystemScore}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Verified Proof Ratio</span>
                <span className="font-mono font-semibold">{analysis.breakdown.verifiedRatio}%</span>
              </div>
            </div>
          </div>

          {analysis.framingGaps.length > 0 && (
            <div className="spark-card p-6 bg-[var(--bg-taupe)]">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-2">
                <ShieldCheck className="h-4 w-4 text-amber-500" />
                Framing Gaps Detected
              </div>
              <p className="text-xs text-[var(--text-secondary)] mb-3">
                Verified in GitHub or Arena, but missing from your resume text:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {analysis.framingGaps.map((s) => (
                  <span
                    key={s}
                    className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="spark-card p-6">
            <h3 className="text-sm font-semibold mb-3">Matched Skills ({analysis.matchedSkills.length})</h3>
            <div className="flex flex-wrap gap-1.5">
              {analysis.matchedSkills.map((s) => (
                <span
                  key={s}
                  className="px-2.5 py-1 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-xs font-medium"
                >
                  {s}
                </span>
              ))}
              {analysis.matchedSkills.length === 0 && (
                <p className="text-xs text-[var(--text-muted)]">No direct overlaps detected yet.</p>
              )}
            </div>
          </div>

          <div className="spark-card p-6">
            <h3 className="text-sm font-semibold mb-3">Priority Gaps ({analysis.missingSkills.length})</h3>
            <div className="space-y-2">
              {analysis.missingSkills.map((m) => (
                <div
                  key={m.skill}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
                >
                  <div>
                    <span className="text-xs font-semibold">{m.skill}</span>
                    <span className="ml-2 text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                      {m.priority}
                    </span>
                  </div>
                  {m.arenaDomain && (
                    <Link to={`/arena/domains/${m.arenaDomain}`} className="text-[11px] font-medium hover:underline">
                      Practice →
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 spark-card p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-5 border-b border-[var(--border-hairline)] mb-6">
            <div>
              <h2 className="text-lg font-medium tracking-[-0.02em]">Actionable Learning Roadmap</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Check off milestones as you master each skill and complete proof projects.
              </p>
            </div>
            <span className="text-xs font-mono font-semibold bg-[var(--bg-elevated)] border border-[var(--border-hairline)] px-3 py-1 rounded-full">
              {completedCount}/{analysis.roadmap.length} completed
            </span>
          </div>

          {analysis.roadmap.length === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--text-muted)]">
              You match all top requirements for this benchmark. Try a Senior role or paste a specific JD!
            </div>
          ) : (
            <div className="space-y-4">
              {analysis.roadmap.map((step) => (
                <div
                  key={step.id}
                  className={`p-4 rounded-2xl border border-[var(--border-hairline)] transition-opacity ${
                    step.completed ? 'bg-[var(--bg-elevated)]/40 opacity-70' : 'bg-[var(--bg-elevated)]/70'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => void toggleRoadmapItem(step.id, !step.completed)}
                      className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {step.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className={`text-sm font-semibold ${step.completed ? 'line-through' : ''}`}>
                          Phase {step.phase}: {step.skill}
                        </h4>
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          ~{step.estimatedHours} hrs · {step.intensity}
                        </span>
                      </div>

                      <p className="text-xs font-medium text-[var(--accent-sage)] mt-1">{step.courseTitle}</p>
                      <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                        <span className="font-semibold text-[var(--text-primary)]">Proof project:</span>{' '}
                        {step.projectPrompt}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <a
                          href={step.courseUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1 spark-pill-ghost bg-[var(--bg-surface)]"
                        >
                          Study guide <ExternalLink className="h-3 w-3" />
                        </a>
                        {step.arenaDomain && (
                          <Link
                            to={`/arena/domains/${step.arenaDomain}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)]"
                          >
                            Practice in Arena <ArrowUpRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
