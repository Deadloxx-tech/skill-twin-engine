import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Download, Eye, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { ApiError, apiRequest } from '../../lib/api';
import { downloadCsv } from './adminUtils';

interface CandidateRef {
  _id: string;
  email: string;
  username: string;
  profile?: { fullName?: string; targetRole?: string };
}

interface InterviewRecord {
  _id: string;
  userId?: CandidateRef | string;
  track: string;
  targetRole: string;
  durationMinutes: number;
  status: 'active' | 'completed';
  overallScore: number | null;
  rubric: { clarity: number; technicalDepth: number; problemSolving: number };
  feedbackSummary: string;
  messages: Array<{ role: 'interviewer' | 'candidate'; content: string; timestamp: string }>;
  createdAt: string;
}

interface InterviewCampaignRow {
  _id: string;
  title: string;
  track: 'technical-screen' | 'coding' | 'system-design' | 'ai-fluency';
  targetRole: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  durationMinutes: number;
  openingPrompt: string;
  evaluationCriteria: string[];
  isAutomated: boolean;
  isActive: boolean;
}

export function AdminInterviewsPage() {
  const [tab, setTab] = useState<'records' | 'campaigns'>('records');
  const [sessions, setSessions] = useState<InterviewRecord[]>([]);
  const [campaigns, setCampaigns] = useState<InterviewCampaignRow[]>([]);
  const [selected, setSelected] = useState<InterviewRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  // New campaign state
  const [title, setTitle] = useState('');
  const [track, setTrack] = useState<'technical-screen' | 'coding' | 'system-design' | 'ai-fluency'>('system-design');
  const [targetRole, setTargetRole] = useState('Backend Engineer');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [durationMinutes, setDurationMinutes] = useState(35);
  const [openingPrompt, setOpeningPrompt] = useState('');
  const [criteriaText, setCriteriaText] = useState('Scalability, Edge-case handling, Complexity clarity');

  const loadAll = async () => {
    try {
      const [sesRes, campRes] = await Promise.all([
        apiRequest<{ sessions: InterviewRecord[] }>(`/admin/interviews?status=${statusFilter}`),
        apiRequest<{ campaigns: InterviewCampaignRow[] }>('/admin/interview-campaigns'),
      ]);
      setSessions(sesRes.sessions);
      setCampaigns(campRes.campaigns);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load interviews');
    }
  };

  useEffect(() => {
    void loadAll();
  }, [statusFilter]);

  const handleAutoGrade = async (id: string) => {
    try {
      const res = await apiRequest<{ session: InterviewRecord }>(`/admin/interviews/${id}/auto-grade`, {
        method: 'POST',
      });
      setSessions((prev) => prev.map((s) => (s._id === id ? { ...s, ...res.session } : s)));
      if (selected?._id === id) setSelected({ ...selected, ...res.session });
      setBanner(`Auto-graded interview (${res.session.overallScore}%).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Auto-grade failed');
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await apiRequest(`/admin/interviews/${id}`, { method: 'DELETE' });
      setSessions((prev) => prev.filter((s) => s._id !== id));
      if (selected?._id === id) setSelected(null);
      setBanner('Interview record deleted.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Delete failed');
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ campaign: InterviewCampaignRow }>('/admin/interview-campaigns', {
        method: 'POST',
        body: JSON.stringify({
          title,
          track,
          targetRole,
          difficulty,
          durationMinutes,
          openingPrompt,
          evaluationCriteria: criteriaText.split(',').map((s) => s.trim()).filter(Boolean),
          isAutomated: true,
        }),
      });
      setCampaigns((prev) => [res.campaign, ...prev]);
      setTitle('');
      setOpeningPrompt('');
      setBanner(`Created automated interview track "${res.campaign.title}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create campaign');
    }
  };

  const toggleCampaign = async (id: string, isActive: boolean) => {
    try {
      const res = await apiRequest<{ campaign: InterviewCampaignRow }>(`/admin/interview-campaigns/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      });
      setCampaigns((prev) => prev.map((c) => (c._id === id ? res.campaign : c)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update campaign');
    }
  };

  const deleteCampaign = async (id: string) => {
    try {
      await apiRequest(`/admin/interview-campaigns/${id}`, { method: 'DELETE' });
      setCampaigns((prev) => prev.filter((c) => c._id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete campaign');
    }
  };

  const exportCsv = () => {
    downloadCsv(
      'skilltwin-interview-records.csv',
      ['Candidate', 'Email', 'Track', 'Target Role', 'Status', 'Score', 'Clarity', 'Tech Depth', 'Problem Solving', 'Date'],
      sessions.map((s) => {
        const u = typeof s.userId === 'object' && s.userId ? s.userId : null;
        return [
          u?.profile?.fullName || u?.username || 'Candidate',
          u?.email || '',
          s.track,
          s.targetRole,
          s.status,
          s.overallScore ?? 'Pending',
          s.rubric?.clarity ?? 0,
          s.rubric?.technicalDepth ?? 0,
          s.rubric?.problemSolving ?? 0,
          new Date(s.createdAt).toISOString(),
        ];
      })
    );
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--accent-sage)]">
            Interview Operations
          </p>
          <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">
            Automated Interview System & Records
          </h1>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary self-start cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Export Records CSV
        </button>
      </div>

      {banner && (
        <div className="px-4 py-3 rounded-2xl bg-[var(--bg-sage)] border border-[var(--accent-sage)]/40 text-xs flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[var(--accent-sage)]" />
          <span>{banner}</span>
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          {error}
        </div>
      )}

      <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
        <button
          type="button"
          onClick={() => setTab('records')}
          className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer ${
            tab === 'records' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          Candidate Interview Records ({sessions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('campaigns')}
          className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer ${
            tab === 'campaigns' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
          }`}
        >
          Automated Interview Campaigns ({campaigns.length})
        </button>
      </div>

      {tab === 'records' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['all', 'active', 'completed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono capitalize border cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[var(--bg-sage)] border-[var(--accent-sage)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="spark-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] text-[10px] font-mono uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="p-3.5">Candidate</th>
                  <th className="p-3.5">Track & Role</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Score / Rubric</th>
                  <th className="p-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {sessions.map((s) => {
                  const u = typeof s.userId === 'object' && s.userId ? s.userId : null;
                  return (
                    <tr key={s._id}>
                      <td className="p-3.5">
                        <div className="font-medium">{u?.profile?.fullName || u?.username || 'Candidate'}</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">{u?.email || ''}</div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-mono uppercase text-[11px]">{s.track}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{s.targetRole}</div>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                            s.status === 'completed'
                              ? 'bg-[var(--bg-sage)] text-[var(--text-primary)]'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono">
                        {s.overallScore !== null ? (
                          <div>
                            <span className="font-semibold text-[var(--accent-sage)]">{s.overallScore}%</span>
                            <div className="text-[10px] text-[var(--text-muted)]">
                              C:{s.rubric.clarity} D:{s.rubric.technicalDepth} P:{s.rubric.problemSolving}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[var(--text-muted)]">In progress ({s.messages.length} msgs)</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelected(s)}
                            className="px-2.5 py-1 rounded-full text-[11px] spark-pill-ghost cursor-pointer"
                          >
                            <Eye className="h-3 w-3 inline mr-1" /> Transcript
                          </button>
                          {s.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleAutoGrade(s._id)}
                              className="px-2.5 py-1 rounded-full text-[11px] spark-pill-primary cursor-pointer"
                            >
                              <Sparkles className="h-3 w-3 inline mr-1" /> Auto-Grade
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteSession(s._id)}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleCreateCampaign} className="lg:col-span-5 spark-card p-6 space-y-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Bot className="h-4 w-4 text-[var(--accent-sage)]" />
              <span>Create Automated Interview Track</span>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Campaign Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Cloud & Distributed Caching Screen"
                className="w-full px-3 py-2 rounded-xl text-xs spark-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Track</label>
                <select
                  value={track}
                  onChange={(e) => setTrack(e.target.value as typeof track)}
                  className="w-full px-3 py-2 rounded-xl text-xs spark-input"
                >
                  <option value="technical-screen">technical-screen</option>
                  <option value="coding">coding</option>
                  <option value="system-design">system-design</option>
                  <option value="ai-fluency">ai-fluency</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                  className="w-full px-3 py-2 rounded-xl text-xs spark-input"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Target Role</label>
                <input
                  type="text"
                  required
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs spark-input"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Duration (mins)</label>
                <input
                  type="number"
                  min="10"
                  max="120"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-xs spark-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">AI Opening Prompt</label>
              <textarea
                rows={3}
                required
                value={openingPrompt}
                onChange={(e) => setOpeningPrompt(e.target.value)}
                placeholder="Ask the candidate to architect a multi-region Redis rate limiter..."
                className="w-full px-3 py-2 rounded-xl text-xs spark-input"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                Rubric Criteria (comma separated)
              </label>
              <input
                type="text"
                value={criteriaText}
                onChange={(e) => setCriteriaText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs spark-input"
              />
            </div>

            <button type="submit" className="w-full py-2.5 text-xs font-semibold spark-pill-primary cursor-pointer">
              <Plus className="h-3.5 w-3.5 inline mr-1" /> Launch Interview Campaign
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {campaigns.map((c) => (
              <div key={c._id} className="spark-card p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{c.title}</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      {c.track} · {c.targetRole} · {c.difficulty} · {c.durationMinutes}m
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleCampaign(c._id, !c.isActive)}
                      className={`px-3 py-1 rounded-full text-[10px] font-mono cursor-pointer ${
                        c.isActive ? 'bg-[var(--bg-sage)]' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      {c.isActive ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteCampaign(c._id)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{c.openingPrompt}</p>
                {c.evaluationCriteria.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {c.evaluationCriteria.map((cr) => (
                      <span key={cr} className="text-[10px] px-2 py-0.5 rounded-full border border-[var(--border-hairline)]">
                        {cr}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transcript Inspection Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col spark-card bg-[var(--bg-surface)] overflow-hidden">
            <div className="p-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">
                  Transcript · {selected.track.toUpperCase()} ({selected.targetRole})
                </h3>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">
                  Score: {selected.overallScore ?? 'Pending'}% · Status: {selected.status}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 clean-scroll">
              {selected.feedbackSummary && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-xs space-y-1">
                  <div className="font-semibold">AI Evaluation Summary</div>
                  <p className="text-[var(--text-secondary)]">{selected.feedbackSummary}</p>
                </div>
              )}

              {selected.messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl text-xs space-y-1 ${
                    m.role === 'interviewer'
                      ? 'bg-[var(--bg-canvas)] border border-[var(--border-hairline)]'
                      : 'bg-[var(--bg-elevated)] border border-[var(--accent-sage)]/30'
                  }`}
                >
                  <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">{m.role}</div>
                  <div className="leading-relaxed whitespace-pre-wrap">{m.content}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
