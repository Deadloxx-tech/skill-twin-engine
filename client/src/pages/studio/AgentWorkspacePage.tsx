import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  History,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Workflow,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, apiRequest } from '../../lib/api';

type AgentPattern =
  | 'orchestrator-workers'
  | 'evaluator-optimizer'
  | 'prompt-chaining'
  | 'tool-augmented-router';

interface AgentBlueprint {
  id: string;
  title: string;
  pattern: AgentPattern;
  category: string;
  description: string;
  defaultGoal: string;
  tools: string[];
}

interface TraceStep {
  stepNumber: number;
  phase: string;
  name: string;
  status: string;
  summary: string;
  outputPreview: string;
  durationMs: number;
}

interface AgentRun {
  _id: string;
  workflowType: string;
  pattern: AgentPattern;
  goal: string;
  intent: string;
  steps: TraceStep[];
  toolsUsed: string[];
  evaluation: {
    overallScore: number;
    rubric: {
      specificity: number;
      grounding: number;
      actionability: number;
      conciseness: number;
    };
    passedThreshold: boolean;
    critique: string;
    refined: boolean;
  };
  finalOutput: string;
  recommendedActions: Array<{ label: string; route: string }>;
  provider: string;
  totalDurationMs: number;
  createdAt: string;
}

export function AgentWorkspacePage() {
  const { user, refreshUser } = useAuth();
  const [tab, setTab] = useState<'studio' | 'history' | 'playbook'>('studio');
  const [blueprints, setBlueprints] = useState<AgentBlueprint[]>([]);
  const [history, setHistory] = useState<AgentRun[]>([]);
  const [goal, setGoal] = useState('');
  const [pattern, setPattern] = useState<AgentPattern>('orchestrator-workers');
  const [activeRun, setActiveRun] = useState<AgentRun | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [bpRes, histRes] = await Promise.all([
        apiRequest<{ blueprints: AgentBlueprint[] }>('/agent/blueprints'),
        apiRequest<{ runs: AgentRun[] }>('/agent/history'),
      ]);
      setBlueprints(bpRes.blueprints);
      setHistory(histRes.runs);
      if (!activeRun && histRes.runs[0]) {
        setActiveRun(histRes.runs[0]);
      }
    } catch {
      // Non-fatal initial load
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const executeAgent = async (goalText: string, selectedPattern: AgentPattern, workflowType = 'studio-lab') => {
    if (!goalText.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ run: AgentRun }>('/agent/run', {
        method: 'POST',
        body: JSON.stringify({ goal: goalText, workflowType, pattern: selectedPattern }),
      });
      setActiveRun(res.run);
      setHistory((prev) => [res.run, ...prev]);
      setTab('studio');
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to execute Agent workflow');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-[11px] font-mono uppercase tracking-wider">
            <Bot className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
            Agentic AI Command Center
          </div>
          <h1 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em]">
            Anthropic-Pattern Agent Studio
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-2xl">
            Run multi-step Orchestrator-Workers & Evaluator-Optimizer workflows backed by your Skill-Twin database,
            live Redis market telemetry, and Arena sandboxes.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3.5 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-mono">
            Plan: <span className="uppercase font-semibold">{user?.plan || 'free'}</span> · Runs:{' '}
            {user?.agentRunsUsed ?? 0}
          </div>
          {user?.plan === 'free' && user?.role !== 'admin' && (
            <Link to="/pricing" className="px-4 py-1.5 text-xs font-semibold spark-pill-primary">
              Upgrade Pro
            </Link>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3 overflow-x-auto">
        {[
          { id: 'studio', label: 'Orchestrator Studio', icon: Workflow },
          { id: 'history', label: `Run History (${history.length})`, icon: History },
          { id: 'playbook', label: 'How Pro Agents Work', icon: Cpu },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Composer + Blueprints */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void executeAgent(goal, pattern);
              }}
              className="spark-card p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Launch Custom Agent Goal</h2>
                <span className="text-[10px] font-mono text-[var(--text-muted)]">Multi-Step Trace</span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Workflow Architecture Pattern
                </label>
                <select
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value as AgentPattern)}
                  className="w-full px-3 py-2 rounded-xl text-xs spark-input"
                >
                  <option value="orchestrator-workers">Orchestrator-Workers (Parallel Tool Fan-Out)</option>
                  <option value="evaluator-optimizer">Evaluator-Optimizer (Rubric Quality Loop)</option>
                  <option value="prompt-chaining">Prompt Chaining (Work Automation Spec)</option>
                  <option value="tool-augmented-router">Tool-Augmented Intent Router</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Objective / Automation Prompt
                </label>
                <textarea
                  rows={4}
                  required
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g., Audit my missing backend skills against live Redis demand and design an automation + SQL practice plan..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input resize-y"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl text-xs bg-red-500/10 border border-red-500/30 text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || goal.trim().length < 4}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                {loading ? 'Orchestrating Workers & Evals...' : 'Run Agentic Workflow'}
              </button>
            </form>

            {/* Curated Blueprints */}
            <div className="space-y-3">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Pre-Built Work Automation Blueprints
              </div>
              {blueprints.map((bp) => (
                <div key={bp.id} className="spark-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{bp.title}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)]">
                      {bp.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{bp.description}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">{bp.pattern}</span>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setGoal(bp.defaultGoal);
                        setPattern(bp.pattern);
                        void executeAgent(bp.defaultGoal, bp.pattern, bp.id);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold spark-pill-ghost cursor-pointer"
                    >
                      Run Blueprint <ArrowUpRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Live Execution Trace & Evaluator Output */}
          <div className="lg:col-span-7 space-y-5">
            {activeRun ? (
              <>
                {/* Pipeline Steps */}
                <div className="spark-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-[var(--accent-sage)]" />
                      <h3 className="text-sm font-semibold">Execution Pipeline Trace</h3>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                      <span>{activeRun.pattern}</span>
                      <span>·</span>
                      <span>{activeRun.totalDurationMs}ms</span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {activeRun.steps.map((step) => (
                      <div
                        key={step.stepNumber}
                        className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-medium">
                            <span className="px-2 py-0.5 rounded-md bg-[var(--bg-sage)] font-mono text-[10px] uppercase">
                              {step.phase}
                            </span>
                            <span>{step.name}</span>
                          </div>
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">{step.durationMs}ms</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{step.summary}</div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)] bg-[var(--bg-surface)] px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)]">
                          {step.outputPreview}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Evaluator Rubric Card */}
                <div className="spark-card p-5 space-y-3 bg-[var(--bg-sage)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <ShieldCheck className="h-4 w-4 text-[var(--accent-sage)]" />
                      Evaluator-Optimizer Quality Gate
                    </div>
                    <span className="text-sm font-mono font-semibold">{activeRun.evaluation.overallScore} / 100</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {Object.entries(activeRun.evaluation.rubric).map(([metric, score]) => (
                      <div key={metric} className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                        <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">{metric}</div>
                        <div className="text-sm font-mono font-semibold mt-0.5">{score}%</div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">{activeRun.evaluation.critique}</p>
                </div>

                {/* Final Output */}
                <div className="spark-card p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                      Synthesized Deliverable
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">{activeRun.provider}</span>
                  </div>

                  <div className="text-xs sm:text-sm text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed">
                    {activeRun.finalOutput}
                  </div>

                  {activeRun.recommendedActions.length > 0 && (
                    <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap gap-2">
                      {activeRun.recommendedActions.map((act) => (
                        <Link
                          key={act.route + act.label}
                          to={act.route}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium spark-pill-ghost"
                        >
                          {act.label}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="spark-card p-10 text-center space-y-3">
                <Bot className="h-8 w-8 mx-auto text-[var(--accent-sage)]" />
                <h3 className="text-base font-medium">Ready to run your first Agentic Workflow</h3>
                <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                  Select a pre-built blueprint on the left or describe a goal to watch the Orchestrator dispatch tools
                  and evaluate the output.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-3">
          {history.length === 0 ? (
            <div className="spark-card p-8 text-center text-xs text-[var(--text-muted)]">
              No agent runs recorded yet. Launch one from the Orchestrator Studio tab.
            </div>
          ) : (
            history.map((run) => (
              <div
                key={run._id}
                onClick={() => {
                  setActiveRun(run);
                  setTab('studio');
                }}
                className="spark-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:border-[var(--accent-sage)]/50"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-sage)] font-mono text-[10px]">
                      {run.pattern}
                    </span>
                    <span className="truncate">{run.goal}</span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-3 font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(run.createdAt).toLocaleString()}
                    </span>
                    <span>Eval {run.evaluation.overallScore}/100</span>
                    <span>{run.totalDurationMs}ms</span>
                  </div>
                </div>
                <span className="text-xs font-medium inline-flex items-center gap-1 text-[var(--accent-sage)] shrink-0">
                  Inspect Trace <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'playbook' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            {
              title: '1. Workflows vs. Autonomous Agents',
              body: 'Use deterministic workflows (Prompt Chaining & Routing) when predictability and latency matter most. Reserve open-ended agent loops for tasks where step count cannot be predicted ahead of time.',
            },
            {
              title: '2. Orchestrator-Workers Fan-Out',
              body: 'Rather than stuffing everything into one giant prompt, split domain concerns into focused parallel workers (Profile Auditor, Market Researcher, Drill Planner) and synthesize strictly grounded outputs.',
            },
            {
              title: '3. Evaluator-Optimizer Quality Gate',
              body: 'Score every response on Specificity, Grounding, Actionability, and Conciseness before exposing it to users or triggering downstream automations.',
            },
            {
              title: '4. Atomic Guardrailed Tools (ACI)',
              body: 'Agent-Computer Interfaces (ACI) need the same care as UI: typed Zod schemas, read-only queries by default, bounded execution budgets, and clear error feedback so agents self-correct safely.',
            },
          ].map((card) => (
            <div key={card.title} className="spark-card p-6 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent-sage)]">
                <CheckCircle2 className="h-4 w-4" />
                Anthropic Engineering Best Practice
              </div>
              <h3 className="text-base font-semibold">{card.title}</h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{card.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
