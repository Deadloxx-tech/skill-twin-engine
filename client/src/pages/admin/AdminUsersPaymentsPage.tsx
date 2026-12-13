import React, { useEffect, useState } from 'react';
import { CheckCircle2, DollarSign, Download, Eye, Search, X } from 'lucide-react';
import { ApiError, apiRequest } from '../../lib/api';
import { downloadCsv } from './adminUtils';

interface AdminUserRow {
  _id: string;
  email: string;
  username: string;
  role: 'user' | 'mentor' | 'admin';
  plan: 'free' | 'pro' | 'team';
  planStatus: string;
  agentRunsUsed: number;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  profile?: { fullName?: string; targetRole?: string; arenaPoints?: number; weeklyHours?: number };
}

interface UserRecordDetail {
  user: AdminUserRow;
  analyses: Array<{ _id: string; targetRole: string; matchScore: number; createdAt: string }>;
  interviews: Array<{ _id: string; track: string; status: string; overallScore: number | null; createdAt: string }>;
  agentRuns: Array<{ _id: string; pattern: string; goal: string; createdAt: string }>;
  payments: Array<{ _id: string; invoiceNumber: string; plan: string; amountCents: number; status: string }>;
}

interface PaymentRow {
  _id: string;
  userEmail: string;
  userName: string;
  plan: 'pro' | 'team';
  billingCycle: 'monthly' | 'annual';
  amountCents: number;
  status: 'paid' | 'pending' | 'refunded' | 'failed';
  provider: string;
  transactionId: string;
  invoiceNumber: string;
  createdAt: string;
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [detail, setDetail] = useState<UserRecordDetail | null>(null);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const loadUsers = async () => {
    try {
      const res = await apiRequest<{ users: AdminUserRow[] }>(
        `/admin/users?q=${encodeURIComponent(search)}&plan=${planFilter}`
      );
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load users');
    }
  };

  useEffect(() => {
    void loadUsers();
  }, [planFilter]);

  const updateUser = async (id: string, patch: Partial<Pick<AdminUserRow, 'role' | 'plan' | 'isActive'>>) => {
    try {
      const res = await apiRequest<{ user: AdminUserRow }>(`/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUsers((prev) => prev.map((u) => (u._id === id ? { ...u, ...res.user } : u)));
      setBanner('Updated user access/subscription.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed');
    }
  };

  const inspectUser = async (id: string) => {
    try {
      const res = await apiRequest<UserRecordDetail>(`/admin/users/${id}/records`);
      setDetail(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not fetch user records');
    }
  };

  const exportCsv = () => {
    downloadCsv(
      'skilltwin-users-directory.csv',
      ['Name', 'Username', 'Email', 'Role', 'Plan', 'Status', 'Target Role', 'Arena Pts', 'Agent Runs', 'Joined'],
      users.map((u) => [
        u.profile?.fullName || '',
        u.username,
        u.email,
        u.role,
        u.plan,
        u.isActive ? 'Active' : 'Suspended',
        u.profile?.targetRole || '',
        u.profile?.arenaPoints ?? 0,
        u.agentRunsUsed ?? 0,
        new Date(u.createdAt).toISOString(),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--accent-sage)]">
            Accounts & Telemetry
          </p>
          <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">User Directory & Activity Records</h1>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary self-start cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Export Users CSV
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

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email, name, or handle..."
            className="w-full pl-10 pr-4 py-2.5 rounded-full text-xs spark-input"
          />
        </div>
        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="px-4 py-2 rounded-full text-xs spark-input"
        >
          <option value="all">All Plans</option>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="team">Team</option>
        </select>
        <button type="button" onClick={() => void loadUsers()} className="px-4 py-2 text-xs font-semibold spark-pill-ghost cursor-pointer">
          Search
        </button>
      </div>

      <div className="spark-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-hairline)] text-[10px] font-mono uppercase text-[var(--text-muted)]">
            <tr>
              <th className="p-3.5">User & Target Role</th>
              <th className="p-3.5">Role</th>
              <th className="p-3.5">Plan</th>
              <th className="p-3.5">Arena / AI Runs</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Records</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {users.map((u) => (
              <tr key={u._id}>
                <td className="p-3.5">
                  <div className="font-medium">{u.profile?.fullName || u.username}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">{u.email}</div>
                  <div className="text-[10px] text-[var(--text-secondary)]">{u.profile?.targetRole || 'Software Engineer'}</div>
                </td>
                <td className="p-3.5">
                  <select
                    value={u.role}
                    onChange={(e) => void updateUser(u._id, { role: e.target.value as AdminUserRow['role'] })}
                    className="px-2.5 py-1 rounded-lg text-xs spark-input"
                  >
                    <option value="user">user</option>
                    <option value="mentor">mentor</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td className="p-3.5">
                  <select
                    value={u.plan}
                    onChange={(e) => void updateUser(u._id, { plan: e.target.value as AdminUserRow['plan'] })}
                    className="px-2.5 py-1 rounded-lg text-xs spark-input"
                  >
                    <option value="free">free</option>
                    <option value="pro">pro</option>
                    <option value="team">team</option>
                  </select>
                </td>
                <td className="p-3.5 font-mono">
                  {u.profile?.arenaPoints ?? 0} pts · {u.agentRunsUsed ?? 0} runs
                </td>
                <td className="p-3.5">
                  <button
                    type="button"
                    onClick={() => void updateUser(u._id, { isActive: !u.isActive })}
                    className={`px-3 py-1 rounded-full text-[11px] font-mono cursor-pointer ${
                      u.isActive ? 'bg-[var(--bg-sage)]' : 'bg-red-500/15 text-red-400'
                    }`}
                  >
                    {u.isActive ? 'Active' : 'Suspended'}
                  </button>
                </td>
                <td className="p-3.5">
                  <button
                    type="button"
                    onClick={() => void inspectUser(u._id)}
                    className="px-3 py-1 rounded-full text-[11px] spark-pill-ghost cursor-pointer"
                  >
                    <Eye className="h-3 w-3 inline mr-1" /> Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col spark-card bg-[var(--bg-surface)] overflow-hidden">
            <div className="p-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">{detail.user.profile?.fullName || detail.user.username}</h3>
                <div className="text-[11px] font-mono text-[var(--text-muted)]">{detail.user.email}</div>
              </div>
              <button type="button" onClick={() => setDetail(null)} className="p-1.5 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs clean-scroll">
              <div>
                <div className="font-mono text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  Skill-Twin Analyses ({detail.analyses.length})
                </div>
                {detail.analyses.map((a) => (
                  <div key={a._id} className="py-1.5 flex justify-between border-b border-[var(--border-hairline)]">
                    <span>{a.targetRole}</span>
                    <span className="font-mono text-[var(--accent-sage)]">{a.matchScore}% match</span>
                  </div>
                ))}
                {detail.analyses.length === 0 && <div className="text-[var(--text-muted)]">No analyses run yet.</div>}
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  Mock Interviews ({detail.interviews.length})
                </div>
                {detail.interviews.map((iv) => (
                  <div key={iv._id} className="py-1.5 flex justify-between border-b border-[var(--border-hairline)]">
                    <span className="uppercase font-mono">{iv.track}</span>
                    <span className="font-mono">{iv.overallScore ?? 'Pending'}% ({iv.status})</span>
                  </div>
                ))}
                {detail.interviews.length === 0 && <div className="text-[var(--text-muted)]">No interviews yet.</div>}
              </div>

              <div>
                <div className="font-mono text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  Agentic AI Workflows ({detail.agentRuns.length})
                </div>
                {detail.agentRuns.map((r) => (
                  <div key={r._id} className="py-1.5 border-b border-[var(--border-hairline)]">
                    <span className="font-mono text-[10px] mr-2 text-[var(--accent-sage)]">[{r.pattern}]</span>
                    <span>{r.goal}</span>
                  </div>
                ))}
                {detail.agentRuns.length === 0 && <div className="text-[var(--text-muted)]">No agent runs yet.</div>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminPaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [grantUserId, setGrantUserId] = useState('');
  const [grantPlan, setGrantPlan] = useState<'pro' | 'team'>('pro');
  const [grantCycle, setGrantCycle] = useState<'monthly' | 'annual'>('monthly');
  const [grantAmountUsd, setGrantAmountUsd] = useState('14');
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    const [payRes, usrRes] = await Promise.all([
      apiRequest<{ payments: PaymentRow[] }>('/admin/payments'),
      apiRequest<{ users: AdminUserRow[] }>('/admin/users'),
    ]);
    setPayments(payRes.payments);
    setUsers(usrRes.users);
    if (!grantUserId && usrRes.users[0]) setGrantUserId(usrRes.users[0]._id);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ payment: PaymentRow }>('/admin/payments/grant', {
        method: 'POST',
        body: JSON.stringify({
          userId: grantUserId,
          plan: grantPlan,
          billingCycle: grantCycle,
          amountCents: Math.round(Number(grantAmountUsd || 0) * 100),
          notes: 'Granted via Admin Revenue Ledger',
        }),
      });
      setPayments((prev) => [res.payment, ...prev]);
      setBanner(`Granted ${grantPlan.toUpperCase()} (${res.payment.invoiceNumber}).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Grant failed');
    }
  };

  const handleRefund = async (id: string) => {
    try {
      const res = await apiRequest<{ payment: PaymentRow }>(`/admin/payments/${id}/refund`, { method: 'POST' });
      setPayments((prev) => prev.map((p) => (p._id === id ? res.payment : p)));
      setBanner(`Refunded ${res.payment.invoiceNumber}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Refund failed');
    }
  };

  const exportCsv = () => {
    downloadCsv(
      'skilltwin-payments-ledger.csv',
      ['Invoice', 'Transaction ID', 'Customer', 'Email', 'Plan', 'Cycle', 'Amount USD', 'Status', 'Provider', 'Date'],
      payments.map((p) => [
        p.invoiceNumber,
        p.transactionId,
        p.userName,
        p.userEmail,
        p.plan,
        p.billingCycle,
        (p.amountCents / 100).toFixed(2),
        p.status,
        p.provider,
        new Date(p.createdAt).toISOString(),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--accent-sage)]">Revenue & Billing</p>
          <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Payments & Premium Subscriptions</h1>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary self-start cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Export Ledger CSV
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

      <form onSubmit={handleGrant} className="spark-card p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
        <div className="md:col-span-2">
          <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">Grant User</label>
          <select value={grantUserId} onChange={(e) => setGrantUserId(e.target.value)} className="w-full px-3 py-2 rounded-xl text-xs spark-input">
            {users.map((u) => (
              <option key={u._id} value={u._id}>
                {u.email} ({u.plan})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">Plan</label>
          <select value={grantPlan} onChange={(e) => setGrantPlan(e.target.value as 'pro' | 'team')} className="w-full px-3 py-2 rounded-xl text-xs spark-input">
            <option value="pro">Pro</option>
            <option value="team">Team</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">Cycle</label>
          <select value={grantCycle} onChange={(e) => setGrantCycle(e.target.value as 'monthly' | 'annual')} className="w-full px-3 py-2 rounded-xl text-xs spark-input">
            <option value="monthly">Monthly</option>
            <option value="annual">Annual</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">Amount (USD)</label>
          <input type="number" min="0" value={grantAmountUsd} onChange={(e) => setGrantAmountUsd(e.target.value)} className="w-full px-3 py-2 rounded-xl text-xs spark-input" />
        </div>
        <button type="submit" className="py-2.5 px-4 text-xs font-semibold spark-pill-primary cursor-pointer">
          <DollarSign className="h-3.5 w-3.5 inline mr-1" /> Grant Plan
        </button>
      </form>

      <div className="spark-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-hairline)] text-[10px] font-mono uppercase text-[var(--text-muted)]">
            <tr>
              <th className="p-3.5">Invoice / TXN</th>
              <th className="p-3.5">Customer</th>
              <th className="p-3.5">Plan</th>
              <th className="p-3.5">Amount</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {payments.map((p) => (
              <tr key={p._id}>
                <td className="p-3.5 font-mono">
                  <div>{p.invoiceNumber}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{p.transactionId}</div>
                </td>
                <td className="p-3.5">
                  <div>{p.userName || 'Member'}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">{p.userEmail}</div>
                </td>
                <td className="p-3.5 uppercase font-mono">
                  {p.plan} · {p.billingCycle}
                </td>
                <td className="p-3.5 font-mono font-semibold">${(p.amountCents / 100).toFixed(2)}</td>
                <td className="p-3.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                      p.status === 'paid' ? 'bg-[var(--bg-sage)]' : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {p.status}
                  </span>
                </td>
                <td className="p-3.5">
                  {p.status === 'paid' && (
                    <button
                      type="button"
                      onClick={() => void handleRefund(p._id)}
                      className="px-3 py-1 rounded-full text-[11px] spark-pill-ghost hover:text-red-400 cursor-pointer"
                    >
                      Refund
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
