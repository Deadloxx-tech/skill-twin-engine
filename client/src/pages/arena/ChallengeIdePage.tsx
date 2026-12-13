import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  Bot,
  CheckCircle2,
  ChevronRight,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { apiRequest } from '../../lib/api';

interface ChallengeDetail {
  slug: string;
  title: string;
  domain: string;
  subdomain: string;
  difficulty: string;
  maxScore: number;
  promptMarkdown: string;
  constraints: string[];
  supportedLanguages: string[];
  starterCode: Record<string, string>;
  sqlSetup?: {
    tableDescriptions: Array<{ table: string; columns: string[] }>;
  };
  testCases: Array<{
    name: string;
    input: string;
    expectedOutput: string;
  }>;
}

interface ExecutionResult {
  status: 'passed' | 'failed' | 'error';
  executionTimeMs: number;
  outputSummary: string;
  newlySolved?: boolean;
  earnedScore?: number;
  columns?: string[];
  rows?: unknown[][];
  testResults: Array<{
    name: string;
    passed: boolean;
    actual?: string;
    expected?: string;
    error?: string;
  }>;
}

interface SubmissionLog {
  _id: string;
  language: string;
  status: string;
  score: number;
  executionTimeMs: number;
  outputSummary: string;
  mode: string;
  createdAt: string;
}

export function ChallengeIdePage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { refreshUser } = useAuth();
  const { theme } = useTheme();

  const [challenge, setChallenge] = useState<ChallengeDetail | null>(null);
  const [solved, setSolved] = useState(false);
  const [submissions, setSubmissions] = useState<SubmissionLog[]>([]);
  const [leftTab, setLeftTab] = useState<'problem' | 'submissions'>('problem');

  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState('');
  const [running, setRunning] = useState(false);
  const [execResult, setExecResult] = useState<ExecutionResult | null>(null);

  const [kodaOpen, setKodaOpen] = useState(true);
  const [kodaMessages, setKodaMessages] = useState<Array<{ role: 'koda' | 'user'; text: string }>>([
    {
      role: 'koda',
      text: "Hi, I'm Koda. Stuck on a query, edge case, or complexity bound? Ask for a hint or click a quick action below.",
    },
  ]);
  const [kodaInput, setKodaInput] = useState('');
  const [kodaLoading, setKodaLoading] = useState(false);

  useEffect(() => {
    apiRequest<{ challenge: ChallengeDetail; solved: boolean; submissions: SubmissionLog[] }>(
      `/arena/challenges/${slug}`
    ).then((res) => {
      setChallenge(res.challenge);
      setSolved(res.solved);
      setSubmissions(res.submissions);
      const defaultLang = res.challenge.supportedLanguages[0] || 'javascript';
      setLanguage(defaultLang);
      setCode(res.challenge.starterCode[defaultLang] || '');
    });
  }, [slug]);

  const handleLanguageChange = (nextLang: string) => {
    setLanguage(nextLang);
    if (challenge?.starterCode[nextLang]) {
      setCode(challenge.starterCode[nextLang]);
    }
  };

  const handleExecute = async (mode: 'run' | 'submit') => {
    if (!challenge) return;
    setRunning(true);
    try {
      const res = await apiRequest<ExecutionResult>(`/arena/challenges/${challenge.slug}/execute`, {
        method: 'POST',
        body: JSON.stringify({ language, code, mode }),
      });
      setExecResult(res);
      if (mode === 'submit' && res.status === 'passed') {
        setSolved(true);
        await refreshUser();
      }
      const updated = await apiRequest<{ submissions: SubmissionLog[] }>(`/arena/challenges/${challenge.slug}`);
      setSubmissions(updated.submissions);
    } finally {
      setRunning(false);
    }
  };

  const askKoda = async (mode: 'hint' | 'explain_error' | 'complexity' | 'chat', customPrompt?: string) => {
    if (!challenge) return;
    const label =
      customPrompt ||
      (mode === 'hint'
        ? 'Give me a Socratic hint.'
        : mode === 'explain_error'
          ? 'Explain my latest error.'
          : 'Review my time & space complexity.');

    setKodaMessages((prev) => [...prev, { role: 'user', text: label }]);
    setKodaInput('');
    setKodaLoading(true);
    try {
      const res = await apiRequest<{ reply: string }>(`/arena/challenges/${challenge.slug}/koda`, {
        method: 'POST',
        body: JSON.stringify({
          mode,
          language,
          code,
          userMessage: customPrompt,
          lastError: execResult?.status !== 'passed' ? execResult?.outputSummary : undefined,
        }),
      });
      setKodaMessages((prev) => [...prev, { role: 'koda', text: res.reply }]);
    } finally {
      setKodaLoading(false);
    }
  };

  if (!challenge) {
    return <div className="p-10 text-sm text-[var(--text-muted)]">Loading coding sandbox...</div>;
  }

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] overflow-hidden">
      <div className="px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] min-w-0">
          <Link to="/arena" className="hover:text-[var(--text-primary)]">
            Prepare
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <Link to={`/arena/domains/${challenge.domain}`} className="hover:text-[var(--text-primary)] uppercase">
            {challenge.domain}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <span className="text-[var(--text-primary)] font-semibold truncate">{challenge.title}</span>
          {solved && (
            <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-emerald-500 font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5" /> Solved
            </span>
          )}
        </div>

        <button
          onClick={() => setKodaOpen((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
            kodaOpen
              ? 'bg-[var(--bg-sage)] border-[var(--border-hairline)] text-[var(--text-primary)]'
              : 'bg-[var(--bg-elevated)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
          }`}
        >
          <Bot className="h-3.5 w-3.5" />
          Ask Koda AI
        </button>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className="w-full lg:w-[38%] border-r border-[var(--border-hairline)] flex flex-col min-h-0 bg-[var(--bg-surface)]">
          <div className="flex border-b border-[var(--border-hairline)] text-xs font-medium">
            <button
              onClick={() => setLeftTab('problem')}
              className={`px-4 py-2.5 border-b-2 transition-colors cursor-pointer ${
                leftTab === 'problem'
                  ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Problem
            </button>
            <button
              onClick={() => setLeftTab('submissions')}
              className={`px-4 py-2.5 border-b-2 transition-colors cursor-pointer ${
                leftTab === 'submissions'
                  ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Submissions ({submissions.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto clean-scroll p-5 space-y-5 text-sm">
            {leftTab === 'problem' ? (
              <>
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-muted)] mb-1">
                    <span className="text-emerald-500 font-semibold">{challenge.difficulty}</span>
                    <span>·</span>
                    <span>{challenge.subdomain}</span>
                    <span>·</span>
                    <span>Max {challenge.maxScore} pts</span>
                  </div>
                  <h1 className="text-xl font-medium tracking-[-0.02em]">{challenge.title}</h1>
                </div>

                <p className="text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                  {challenge.promptMarkdown}
                </p>

                {challenge.constraints.length > 0 && (
                  <div>
                    <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-mono mb-2">
                      Constraints
                    </h3>
                    <ul className="space-y-1 text-xs font-mono text-[var(--text-secondary)] list-disc list-inside">
                      {challenge.constraints.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {challenge.sqlSetup?.tableDescriptions && (
                  <div>
                    <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-mono mb-2">
                      SQL Schema
                    </h3>
                    <div className="space-y-2.5">
                      {challenge.sqlSetup.tableDescriptions.map((t) => (
                        <div
                          key={t.table}
                          className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3"
                        >
                          <div className="text-xs font-mono font-semibold text-emerald-500 mb-1.5">{t.table}</div>
                          <div className="flex flex-wrap gap-1.5">
                            {t.columns.map((col) => (
                              <span
                                key={col}
                                className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px] font-mono"
                              >
                                {col}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {challenge.testCases.length > 0 && (
                  <div>
                    <h3 className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-mono mb-2">
                      Sample Cases
                    </h3>
                    <div className="space-y-2">
                      {challenge.testCases.map((tc) => (
                        <div
                          key={tc.name}
                          className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3 text-xs font-mono"
                        >
                          <div className="text-[var(--text-muted)] mb-1">{tc.name}</div>
                          <div>Input: {tc.input}</div>
                          <div className="text-emerald-500 mt-0.5">Expected: {tc.expectedOutput}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-2.5">
                {submissions.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">No submissions recorded yet.</p>
                ) : (
                  submissions.map((sub) => (
                    <div
                      key={sub._id}
                      className="rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-semibold uppercase ${
                            sub.status === 'passed' ? 'text-emerald-500' : 'text-red-500'
                          }`}
                        >
                          {sub.status} ({sub.mode})
                        </span>
                        <span className="font-mono text-[var(--text-muted)]">
                          {sub.language} · {sub.executionTimeMs}ms
                        </span>
                      </div>
                      <p className="text-[var(--text-secondary)] mt-1">{sub.outputSummary}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div className="px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="px-3 py-1 rounded-full text-xs spark-input"
              >
                {challenge.supportedLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang.toUpperCase()}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setCode(challenge.starterCode[language] || '')}
                title="Reset starter code"
                className="p-1.5 rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => void handleExecute('run')}
                disabled={running}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium spark-pill-ghost bg-[var(--bg-surface)] disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                Run Code
              </button>
              <button
                onClick={() => void handleExecute('submit')}
                disabled={running}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
              >
                {running ? 'Running...' : 'Submit'}
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0">
            <Editor
              height="100%"
              language={language === 'cpp' ? 'cpp' : language}
              theme={theme === 'dark' ? 'vs-dark' : 'light'}
              value={code}
              onChange={(val) => setCode(val || '')}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                fontFamily: '"JetBrains Mono", monospace',
                padding: { top: 12 },
                scrollBeyondLastLine: false,
              }}
            />
          </div>

          <div className="h-52 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col min-h-0">
            <div className="px-4 py-1.5 border-b border-[var(--border-hairline)] flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
              <span className="flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-emerald-500" />
                TERMINAL OUTPUT
              </span>
              {execResult && <span>{execResult.executionTimeMs}ms</span>}
            </div>

            <div className="flex-1 overflow-y-auto clean-scroll p-4 font-mono text-xs space-y-3">
              {!execResult ? (
                <div className="text-[var(--text-muted)]">
                  Click "Run Code" to execute against sample cases or SQL sandbox.
                </div>
              ) : (
                <>
                  <div
                    className={`flex items-center gap-2 font-semibold ${
                      execResult.status === 'passed' ? 'text-emerald-500' : 'text-red-500'
                    }`}
                  >
                    {execResult.status === 'passed' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{execResult.outputSummary}</span>
                    {execResult.newlySolved && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-[10px]">
                        +{execResult.earnedScore} PTS UNLOCKED
                      </span>
                    )}
                  </div>

                  {execResult.columns && execResult.rows && execResult.rows.length > 0 && (
                    <div className="overflow-x-auto border border-[var(--border-hairline)] rounded-xl bg-[var(--bg-surface)]">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                          <tr>
                            {execResult.columns.map((col) => (
                              <th key={col} className="px-3 py-1.5 border-b border-[var(--border-hairline)]">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                          {execResult.rows.map((row, idx) => (
                            <tr key={idx}>
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-3 py-1">
                                  {String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {execResult.testResults.map((t, i) => (
                      <div
                        key={i}
                        className={`p-2.5 rounded-xl border ${
                          t.passed
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
                            : 'bg-red-500/10 border-red-500/20 text-red-500'
                        }`}
                      >
                        <div className="font-semibold">
                          {t.passed ? 'PASS' : 'FAIL'}: {t.name}
                        </div>
                        {t.error && <div className="mt-0.5">{t.error}</div>}
                        {!t.passed && t.actual !== undefined && (
                          <div className="text-[var(--text-secondary)] mt-0.5">
                            Got: {t.actual} | Expected: {t.expected}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {kodaOpen && (
          <aside className="w-80 border-l border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col min-h-0 pb-14">
            <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center gap-2">
              <div className="h-6 w-6 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] flex items-center justify-center">
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
              </div>
              <div>
                <div className="text-xs font-semibold">Koda</div>
                <div className="text-[10px] text-[var(--text-muted)]">AI Coding & SQL Mentor</div>
              </div>
            </div>

            <div className="p-2.5 border-b border-[var(--border-hairline)] flex flex-wrap gap-1.5">
              <button
                onClick={() => void askKoda('hint')}
                disabled={kodaLoading}
                className="px-2.5 py-1 text-[11px] font-medium spark-pill-ghost cursor-pointer"
              >
                Get a Hint
              </button>
              <button
                onClick={() => void askKoda('explain_error')}
                disabled={kodaLoading}
                className="px-2.5 py-1 text-[11px] font-medium spark-pill-ghost cursor-pointer"
              >
                Explain Error
              </button>
              <button
                onClick={() => void askKoda('complexity')}
                disabled={kodaLoading}
                className="px-2.5 py-1 text-[11px] font-medium spark-pill-ghost cursor-pointer"
              >
                Complexity
              </button>
            </div>

            <div className="flex-1 overflow-y-auto clean-scroll p-3 space-y-3 text-xs">
              {kodaMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl whitespace-pre-line leading-relaxed border border-[var(--border-hairline)] ${
                    m.role === 'koda' ? 'bg-[var(--bg-elevated)]' : 'bg-[var(--bg-sage)] ml-4'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {kodaLoading && <div className="text-[var(--text-muted)] italic px-2">Koda is analyzing your code...</div>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!kodaInput.trim() || kodaLoading) return;
                void askKoda('chat', kodaInput.trim());
              }}
              className="p-3 border-t border-[var(--border-hairline)] flex gap-2"
            >
              <input
                type="text"
                value={kodaInput}
                onChange={(e) => setKodaInput(e.target.value)}
                placeholder="Ask Koda about this problem..."
                className="flex-1 px-3 py-1.5 rounded-full text-xs spark-input"
              />
              <button
                type="submit"
                disabled={kodaLoading}
                className="p-2 rounded-full spark-pill-primary disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
