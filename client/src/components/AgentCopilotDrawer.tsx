import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { ApiError, apiRequest } from '../lib/api';

interface TraceStep {
  stepNumber: number;
  phase: string;
  name: string;
  status: string;
  summary: string;
  outputPreview: string;
  durationMs: number;
}

interface AgentRunResult {
  _id: string;
  pattern: string;
  intent: string;
  steps: TraceStep[];
  toolsUsed: string[];
  evaluation: {
    overallScore: number;
    passedThreshold: boolean;
    critique: string;
  };
  finalOutput: string;
  recommendedActions: Array<{ label: string; route: string }>;
  provider: string;
  totalDurationMs: number;
}

export function AgentCopilotDrawer() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [goal, setGoal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AgentRunResult | null>(null);
  const [showTrace, setShowTrace] = useState(true);

  const runGoal = async (promptText: string) => {
    if (!promptText.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ run: AgentRunResult }>('/agent/run', {
        method: 'POST',
        body: JSON.stringify({ goal: promptText, workflowType: 'copilot-drawer' }),
      });
      setResult(res.run);
      setGoal('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Agent execution failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--pill-bg)] text-[var(--pill-fg)] shadow-xl text-xs font-semibold hover:opacity-95 transition-all cursor-pointer"
        >
          <Bot className="h-4 w-4 text-[var(--accent-sage)]" />
          <span>Twin Agent AI</span>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex justify-start">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setOpen(false)} />

          <aside className="relative z-10 w-full max-w-md h-full bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] flex flex-col shadow-2xl">
            <div className="p-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-[var(--bg-sage)] border border-[var(--border-hairline)] flex items-center justify-center">
                  <Sparkles className="h-4 w-4 text-[var(--accent-sage)]" />
                </div>
                <div>
                  <div className="text-xs font-semibold">Twin Orchestrator Agent</div>
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">
                    Anthropic-pattern · Tools + Evaluator
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    navigate('/studio/agents');
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium spark-pill-ghost cursor-pointer"
                >
                  Full Lab
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  aria-label="Close Agent Drawer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 clean-scroll">
              {/* Quick Launch Prompts */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  One-Click Automations
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Audit my top skill gaps & recommend drills',
                    'Summarize today’s hottest job demand',
                    'Design a weekly AI work automation pipeline',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={loading}
                      onClick={() => runGoal(preset)}
                      className="text-left px-3 py-1.5 rounded-xl text-[11px] bg-[var(--bg-elevated)] border border-[var(--border-hairline)] hover:border-[var(--accent-sage)]/50 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {loading && (
                <div className="p-4 rounded-2xl bg-[var(--bg-sage)] border border-[var(--border-hairline)] flex items-center gap-3 text-xs">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-sage)]" />
                  <span>Routing intent, running parallel DB/Redis tools & evaluating output…</span>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl text-xs bg-red-500/10 border border-red-500/30 text-red-400">
                  {error}
                </div>
              )}

              {result && !loading && (
                <div className="space-y-3">
                  {/* Collapsible Anthropic Execution Trace */}
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowTrace((v) => !v)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-mono cursor-pointer hover:bg-[var(--bg-elevated)]"
                    >
                      <span className="flex items-center gap-2">
                        <Wrench className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                        Trace · {result.steps.length} steps ({result.totalDurationMs}ms)
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-[var(--accent-sage)]">Eval {result.evaluation.overallScore}/100</span>
                        {showTrace ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </span>
                    </button>

                    {showTrace && (
                      <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-[var(--border-hairline)]">
                        {result.steps.map((s) => (
                          <div key={s.stepNumber} className="text-[11px] space-y-0.5">
                            <div className="flex items-center justify-between font-medium">
                              <span>
                                0{s.stepNumber}. {s.name}
                              </span>
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">{s.durationMs}ms</span>
                            </div>
                            <div className="text-[10px] text-[var(--text-secondary)]">{s.outputPreview}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Final Verified Response */}
                  <div className="spark-card p-4 space-y-3">
                    <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1 text-[var(--accent-sage)]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Evaluator Verified · {result.pattern}
                      </span>
                      <span>{result.provider}</span>
                    </div>

                    <div className="text-xs text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                      {result.finalOutput}
                    </div>

                    {result.recommendedActions.length > 0 && (
                      <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap gap-1.5">
                        {result.recommendedActions.map((act) => (
                          <button
                            key={act.route + act.label}
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              navigate(act.route);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--bg-sage)] border border-[var(--border-hairline)] hover:opacity-85 cursor-pointer"
                          >
                            {act.label}
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runGoal(goal);
              }}
              className="p-3.5 border-t border-[var(--border-hairline)] flex items-center gap-2"
            >
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Ask the Orchestrator Agent anything..."
                className="flex-1 px-3.5 py-2.5 rounded-full text-xs spark-input"
              />
              <button
                type="submit"
                disabled={loading || goal.trim().length < 4}
                className="p-2.5 rounded-full bg-[var(--pill-bg)] text-[var(--pill-fg)] cursor-pointer disabled:opacity-40"
                aria-label="Run Agent"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
