import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Bot,
  Briefcase,
  CreditCard,
  Download,
  Loader2,
  RefreshCw,
  TrendingUp,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { downloadCsv } from './adminUtils';

interface OverviewResponse {
  kpis: {
    totalUsers: number;
    activeUsers: number;
    proUsers: number;
    teamUsers: number;
    totalAnalyses: number;
    totalChallenges: number;
    totalSubmissions: number;
    totalMarketJobs: number;
    totalAgentRuns: number;
    openContacts: number;
    totalRevenueUsd: number;
    mrrUsd: number;
    paidPaymentsCount: number;
    refundedPaymentsCount: number;
  };
  recentUsers: Array<{
    _id: string;
    email: string;
    username: string;
    role: string;
    plan: string;
    isActive: boolean;
    createdAt: string;
    profile?: { fullName?: string };
  }>;
  recentAuditLogs: Array<{
    _id: string;
    action: string;
    ip: string;
    createdAt: string;
  }>;
}

interface ReportSeriesItem {
  key: string;
  label: string;
  users: number;
  revenueUsd: number;
  paidCount: number;
  analyses: number;
  agentRuns: number;
  interviews: number;
  submissions: number;
}

interface ReportsResponse {
  granularity: 'weekly' | 'monthly' | 'yearly';
  generatedAt: string;
  series: ReportSeriesItem[];
  topTargetRoles: Array<{ role: string; count: number }>;
  planBreakdown: Array<{ plan: string; count: number }>;
  trendingSkills: Array<{ skill: string; count: number }>;
  interviewSummary: { total: number; completed: number; avgScore: number };
}

export function AdminOverviewPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<OverviewResponse>('/admin/overview');
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading || !data) {
    return (
      <div className="py-20 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading Executive Command Telemetry...
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--accent-sage)]">
            Executive Overview
          </p>
          <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Platform Operations & Health</h1>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium spark-pill-ghost self-start cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh KPIs
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Revenue',
            value: `$${kpis.totalRevenueUsd.toLocaleString()}`,
            sub: `MRR $${kpis.mrrUsd} · ${kpis.paidPaymentsCount} paid`,
            icon: CreditCard,
            to: '/admin/payments',
          },
          {
            label: 'Registered Users',
            value: kpis.totalUsers,
            sub: `${kpis.proUsers} Pro · ${kpis.teamUsers} Team · ${kpis.activeUsers} Active`,
            icon: Users,
            to: '/admin/users',
          },
          {
            label: 'AI & Analyses',
            value: `${kpis.totalAgentRuns} Agents`,
            sub: `${kpis.totalAnalyses} Twin Audits · ${kpis.totalSubmissions} Code Runs`,
            icon: Bot,
            to: '/admin/reports',
          },
          {
            label: 'Jobs & Support',
            value: `${kpis.totalMarketJobs} Jobs`,
            sub: `${kpis.totalChallenges} Challenges · ${kpis.openContacts} Open Tickets`,
            icon: Briefcase,
            to: '/admin/jobs',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.to} className="spark-card p-5 space-y-2 hover:border-[var(--accent-sage)]/60">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-[var(--accent-sage)]" />
              </div>
              <div className="text-2xl font-mono font-semibold">{card.value}</div>
              <div className="text-[11px] text-[var(--text-secondary)]">{card.sub}</div>
            </Link>
          );
        })}
      </div>

      {/* Quick Action Modules */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            title: 'Weekly / Monthly / Yearly Reports',
            desc: 'Inspect cohort signups, revenue curves, interview averages, and export CSV reports.',
            to: '/admin/reports',
            cta: 'Open Statistics',
          },
          {
            title: 'Job Posting & Automated Tasks',
            desc: 'Publish Skill-Twin Direct jobs to Live Market and trigger automated feed/Redis syncs.',
            to: '/admin/jobs',
            cta: 'Manage Jobs & Tasks',
          },
          {
            title: 'Automated Interview System',
            desc: 'Review candidate transcripts, auto-grade active interviews, and configure interview tracks.',
            to: '/admin/interviews',
            cta: 'Open Interview Ops',
          },
        ].map((box) => (
          <div key={box.title} className="spark-card p-5 flex flex-col justify-between space-y-4 bg-[var(--bg-sage)]">
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold">{box.title}</h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{box.desc}</p>
            </div>
            <Link to={box.to} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              {box.cta} <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ))}
      </div>

      {/* Recent Signups & Audit Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="spark-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Latest User Signups</h3>
            <Link to="/admin/users" className="text-[11px] text-[var(--accent-sage)] hover:underline">
              Full Directory →
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {data.recentUsers.map((u) => (
              <div key={u._id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium">{u.profile?.fullName || u.username}</div>
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">{u.email}</div>
                </div>
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase">
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-sage)]">{u.plan}</span>
                  <span className="px-2 py-0.5 rounded-full border border-[var(--border-hairline)]">{u.role}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="spark-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Security & Admin Audit Stream</h3>
            <Link to="/admin/settings" className="text-[11px] text-[var(--accent-sage)] hover:underline">
              View All →
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-hairline)]">
            {data.recentAuditLogs.map((log) => (
              <div key={log._id} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Activity className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                  <span className="font-mono font-medium">{log.action}</span>
                </div>
                <div className="text-[10px] font-mono text-[var(--text-muted)]">
                  {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  const [granularity, setGranularity] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [metric, setMetric] = useState<'revenueUsd' | 'users' | 'analyses' | 'agentRuns' | 'interviews' | 'submissions'>('users');
  const [report, setReport] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = async (g: 'weekly' | 'monthly' | 'yearly') => {
    setLoading(true);
    try {
      const res = await apiRequest<ReportsResponse>(`/admin/reports?granularity=${g}`);
      setReport(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport(granularity);
  }, [granularity]);

  const exportCsv = () => {
    if (!report) return;
    downloadCsv(
      `skilltwin-${report.granularity}-report.csv`,
      ['Period', 'New Users', 'Revenue (USD)', 'Paid Orders', 'Analyses', 'Agent Runs', 'Mock Interviews', 'Code Submissions'],
      report.series.map((s) => [s.label, s.users, s.revenueUsd, s.paidCount, s.analyses, s.agentRuns, s.interviews, s.submissions])
    );
  };

  const maxVal = report ? Math.max(1, ...report.series.map((s) => Number(s[metric]) || 0)) : 1;

  return (
    <div className="space-y-7">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--accent-sage)]">
            Time-Series Analytics
          </p>
          <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Weekly, Monthly & Yearly Reports</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            {(['weekly', 'monthly', 'yearly'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize cursor-pointer ${
                  granularity === g ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {loading || !report ? (
        <div className="py-20 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" /> Aggregating MongoDB statistics...
        </div>
      ) : (
        <>
          {/* Interactive Metric Chart */}
          <div className="spark-card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <BarChart3 className="h-4 w-4 text-[var(--accent-sage)]" />
                <span className="capitalize">{report.granularity} Trend Breakdown</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'users', label: 'New Users' },
                  { id: 'revenueUsd', label: 'Revenue ($)' },
                  { id: 'agentRuns', label: 'Agent Runs' },
                  { id: 'analyses', label: 'Analyses' },
                  { id: 'interviews', label: 'Interviews' },
                  { id: 'submissions', label: 'Code Runs' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetric(m.id as typeof metric)}
                    className={`px-3 py-1 rounded-full text-[11px] font-mono border cursor-pointer ${
                      metric === m.id
                        ? 'bg-[var(--bg-sage)] border-[var(--accent-sage)] text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean Responsive Bar Graph */}
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-3 items-end h-52 pt-6 px-2 border-b border-[var(--border-hairline)]">
              {report.series.map((item) => {
                const val = Number(item[metric]) || 0;
                const heightPct = Math.max(6, Math.round((val / maxVal) * 100));
                return (
                  <div key={item.key} className="flex flex-col items-center justify-end h-full gap-2">
                    <span className="text-[11px] font-mono font-semibold">
                      {metric === 'revenueUsd' ? `$${val}` : val}
                    </span>
                    <div className="w-full max-w-[44px] h-32 flex items-end bg-[var(--bg-elevated)] rounded-t-xl overflow-hidden">
                      <div
                        className="w-full bg-[var(--accent-sage)] rounded-t-xl transition-all duration-300"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-[var(--text-muted)] text-center truncate w-full">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Detailed Period Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-hairline)] text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="py-2.5 pr-4">Period</th>
                    <th className="py-2.5 px-3">Users</th>
                    <th className="py-2.5 px-3">Revenue</th>
                    <th className="py-2.5 px-3">Paid Orders</th>
                    <th className="py-2.5 px-3">Analyses</th>
                    <th className="py-2.5 px-3">Agent Runs</th>
                    <th className="py-2.5 px-3">Interviews</th>
                    <th className="py-2.5 pl-3">Submissions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)] font-mono">
                  {report.series.map((row) => (
                    <tr key={row.key}>
                      <td className="py-2.5 pr-4 font-medium">{row.label}</td>
                      <td className="py-2.5 px-3">{row.users}</td>
                      <td className="py-2.5 px-3 text-[var(--accent-sage)]">${row.revenueUsd.toFixed(2)}</td>
                      <td className="py-2.5 px-3">{row.paidCount}</td>
                      <td className="py-2.5 px-3">{row.analyses}</td>
                      <td className="py-2.5 px-3">{row.agentRuns}</td>
                      <td className="py-2.5 px-3">{row.interviews}</td>
                      <td className="py-2.5 pl-3">{row.submissions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottom Intelligence Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="spark-card p-5 space-y-3">
              <h3 className="text-sm font-semibold">Top Candidate Target Roles</h3>
              <div className="space-y-2">
                {report.topTargetRoles.map((r) => (
                  <div key={r.role} className="flex items-center justify-between text-xs">
                    <span className="truncate pr-2">{r.role}</span>
                    <span className="font-mono px-2 py-0.5 rounded-full bg-[var(--bg-sage)]">{r.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="spark-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--accent-sage)]" />
                <h3 className="text-sm font-semibold">Top Redis Market Skills</h3>
              </div>
              <div className="space-y-2">
                {report.trendingSkills.slice(0, 6).map((s) => (
                  <div key={s.skill} className="flex items-center justify-between text-xs">
                    <span>{s.skill}</span>
                    <span className="font-mono text-[var(--text-muted)]">{s.count} signals</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="spark-card p-5 space-y-4">
              <h3 className="text-sm font-semibold">Subscriptions & Interview Avg</h3>
              <div className="space-y-2">
                {report.planBreakdown.map((p) => (
                  <div key={p.plan} className="flex items-center justify-between text-xs font-mono">
                    <span className="uppercase">{p.plan}</span>
                    <span>{p.count} users</span>
                  </div>
                ))}
              </div>
              <div className="pt-3 border-t border-[var(--border-hairline)] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Total Mock Interviews</span>
                  <span className="font-mono font-semibold">{report.interviewSummary.total}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Completed Avg Score</span>
                  <span className="font-mono font-semibold text-[var(--accent-sage)]">
                    {report.interviewSummary.avgScore}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
