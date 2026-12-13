import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, CheckCircle2, Send, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';

interface InterviewSessionItem {
  _id: string;
  track: string;
  targetRole: string;
  durationMinutes: number;
  status: 'active' | 'completed';
  messages: Array<{ role: 'interviewer' | 'candidate'; content: string; timestamp: string }>;
  overallScore: number | null;
  rubric: { clarity: number; technicalDepth: number; problemSolving: number };
  feedbackSummary: string;
  createdAt: string;
}

const TRACKS = [
  { id: 'technical-screen', label: 'Technical Screen (30m)' },
  { id: 'coding', label: 'Coding Interview (60m)' },
  { id: 'system-design', label: 'System Design (60m)' },
  { id: 'ai-fluency', label: 'AI Fluency (20m)' },
];

export function MockInterviewsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshUser } = useAuth();
  const [sessions, setSessions] = useState<InterviewSessionItem[]>([]);
  const [active, setActive] = useState<InterviewSessionItem | null>(null);
  const [answer, setAnswer] = useState('');
  const [sending, setSending] = useState(false);

  const selectedId = searchParams.get('session');

  useEffect(() => {
    apiRequest<{ sessions: InterviewSessionItem[] }>('/arena/interviews').then((res) => {
      setSessions(res.sessions);
      if (selectedId) {
        const found = res.sessions.find((s) => s._id === selectedId);
        if (found) setActive(found);
      } else if (res.sessions[0]) {
        setActive(res.sessions[0]);
      }
    });
  }, [selectedId]);

  const startNew = async (track: string) => {
    const res = await apiRequest<{ session: InterviewSessionItem }>('/arena/interviews', {
      method: 'POST',
      body: JSON.stringify({ track }),
    });
    setSessions((prev) => [res.session, ...prev]);
    setActive(res.session);
    setSearchParams({ session: res.session._id });
  };

  const sendResponse = async (finish = false) => {
    if (!active || !answer.trim()) return;
    setSending(true);
    try {
      const res = await apiRequest<{ session: InterviewSessionItem }>(
        `/arena/interviews/${active._id}/respond`,
        {
          method: 'POST',
          body: JSON.stringify({ answer: answer.trim(), finish }),
        }
      );
      setActive(res.session);
      setSessions((prev) => prev.map((s) => (s._id === res.session._id ? res.session : s)));
      setAnswer('');
      if (finish) await refreshUser();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-8 pb-20 grid grid-cols-1 lg:grid-cols-4 gap-6">
      <aside className="space-y-4">
        <div className="spark-card p-4 space-y-2">
          <h2 className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Start Mock Interview
          </h2>
          {TRACKS.map((t) => (
            <button
              key={t.id}
              onClick={() => void startNew(t.id)}
              className="w-full text-left px-3 py-2 rounded-xl bg-[var(--bg-elevated)] hover:bg-[var(--bg-sage)] text-xs font-medium transition-colors cursor-pointer"
            >
              + {t.label}
            </button>
          ))}
        </div>

        <div className="spark-card p-4 space-y-2">
          <h2 className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-2">
            Recent Sessions
          </h2>
          {sessions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">No interview sessions yet.</p>
          ) : (
            sessions.map((s) => (
              <button
                key={s._id}
                onClick={() => {
                  setActive(s);
                  setSearchParams({ session: s._id });
                }}
                className={`w-full text-left p-2.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                  active?._id === s._id
                    ? 'bg-[var(--bg-sage)] border-[var(--border-hairline)]'
                    : 'border-transparent hover:bg-[var(--bg-elevated)]'
                }`}
              >
                <div className="font-semibold capitalize">{s.track.replace('-', ' ')}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono">
                  {s.status === 'completed' ? `Score: ${s.overallScore}%` : 'In Progress'}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      <div className="lg:col-span-3 spark-card flex flex-col min-h-[540px]">
        {!active ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
            <Sparkles className="h-8 w-8 text-[var(--accent-sage)] mb-3" />
            <h3 className="text-lg font-medium">Koda AI Interview Room</h3>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mt-1">
              Choose an interview format on the left to practice live technical Q&A with instant rubric evaluation.
            </p>
          </div>
        ) : (
          <>
            <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold capitalize">
                  {active.track.replace('-', ' ')} — {active.targetRole}
                </h2>
                <p className="text-xs text-[var(--text-muted)] font-mono">
                  Interviewer: Koda · {active.durationMinutes} min format
                </p>
              </div>
              {active.status === 'completed' && active.overallScore !== null && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-xs font-mono font-semibold">
                  <Award className="h-4 w-4 text-emerald-500" />
                  Final Score: {active.overallScore}%
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto clean-scroll p-6 space-y-4">
              {active.messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-2xl text-sm leading-relaxed max-w-3xl border border-[var(--border-hairline)] ${
                    m.role === 'interviewer' ? 'bg-[var(--bg-elevated)]' : 'bg-[var(--bg-sage)] ml-auto'
                  }`}
                >
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    {m.role === 'interviewer' ? 'Koda (Interviewer)' : 'You'}
                  </div>
                  {m.content}
                </div>
              ))}

              {active.status === 'completed' && (
                <div className="p-5 rounded-2xl bg-[var(--bg-sage)] border border-[var(--border-hairline)] space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Interview Evaluation Rubric
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-xs font-mono">
                    <div>
                      <div className="text-[var(--text-muted)]">Clarity</div>
                      <div className="text-lg font-bold">{active.rubric.clarity}%</div>
                    </div>
                    <div>
                      <div className="text-[var(--text-muted)]">Technical Depth</div>
                      <div className="text-lg font-bold">{active.rubric.technicalDepth}%</div>
                    </div>
                    <div>
                      <div className="text-[var(--text-muted)]">Problem Solving</div>
                      <div className="text-lg font-bold">{active.rubric.problemSolving}%</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {active.status === 'active' && (
              <div className="p-4 border-t border-[var(--border-hairline)] space-y-3">
                <textarea
                  rows={3}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Write your technical answer clearly, including trade-offs and edge cases..."
                  className="w-full rounded-xl p-3 text-sm spark-input"
                />
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => void sendResponse(true)}
                    disabled={sending || !answer.trim()}
                    className="px-4 py-2 text-xs font-medium spark-pill-ghost disabled:opacity-50 cursor-pointer"
                  >
                    Submit Final & Score
                  </button>
                  <button
                    onClick={() => void sendResponse(false)}
                    disabled={sending || !answer.trim()}
                    className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sending ? 'Evaluating...' : 'Send Answer'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
