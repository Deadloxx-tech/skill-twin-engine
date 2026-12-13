import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MessageSquare, Plus, Send, Shield, Terminal, Trash2 } from 'lucide-react';
import { ApiError, apiRequest } from '../../lib/api';

interface ContactRow {
  _id: string;
  ticketCode: string;
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply: string;
}

interface ChallengeRow {
  _id: string;
  slug: string;
  title: string;
  domain: string;
  difficulty: string;
  maxScore: number;
}

interface PlatformSettings {
  maintenanceMode: boolean;
  allowRegistrations: boolean;
  freeAgentRunsLimit: number;
  proMonthlyPriceUsd: number;
  teamMonthlyPriceUsd: number;
  agentDefaultModel: string;
  featuredAnnouncement: string;
}

interface AuditLogRow {
  _id: string;
  action: string;
  ip: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

interface EmailLogRow {
  _id: string;
  toEmail: string;
  category: string;
  subject: string;
  status: string;
  createdAt: string;
}

export function AdminGovernancePage() {
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [challenges, setChallenges] = useState<ChallengeRow[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogRow[]>([]);
  const [updateHeadline, setUpdateHeadline] = useState('');
  const [updateMessage, setUpdateMessage] = useState('');
  const [updateAudience, setUpdateAudience] = useState<'all_opted_in' | 'pro_and_team'>('all_opted_in');
  const [sendingMail, setSendingMail] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [newChallengeTitle, setNewChallengeTitle] = useState('');
  const [newChallengeDomain, setNewChallengeDomain] = useState('sql');
  const [newChallengeDifficulty, setNewChallengeDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      apiRequest<{ contacts: ContactRow[] }>('/admin/contacts'),
      apiRequest<{ challenges: ChallengeRow[] }>('/admin/challenges'),
      apiRequest<{ logs: EmailLogRow[] }>('/admin/emails/logs'),
    ])
      .then(([c, ch, em]) => {
        setContacts(c.contacts);
        setChallenges(ch.challenges);
        setEmailLogs(em.logs);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load governance data'));
  }, []);

  const handleBroadcastSystemUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingMail(true);
    try {
      const res = await apiRequest<{ recipients: number; sentCount: number }>('/admin/emails/system-update', {
        method: 'POST',
        body: JSON.stringify({ headline: updateHeadline, message: updateMessage, audience: updateAudience }),
      });
      setUpdateHeadline('');
      setUpdateMessage('');
      setBanner(`System update email processed for ${res.sentCount}/${res.recipients} subscribers.`);
      const logsRes = await apiRequest<{ logs: EmailLogRow[] }>('/admin/emails/logs');
      setEmailLogs(logsRes.logs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'System broadcast failed');
    } finally {
      setSendingMail(false);
    }
  };

  const handleSendAllJobDigests = async () => {
    setSendingMail(true);
    try {
      const res = await apiRequest<{ usersNotified: number; totalEvaluated: number }>('/admin/emails/job-digest', {
        method: 'POST',
      });
      setBanner(`Sent personalized skill-matched job digests to ${res.usersNotified}/${res.totalEvaluated} users.`);
      const logsRes = await apiRequest<{ logs: EmailLogRow[] }>('/admin/emails/logs');
      setEmailLogs(logsRes.logs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Job digest dispatch failed');
    } finally {
      setSendingMail(false);
    }
  };

  const handleContactResolve = async (id: string) => {
    try {
      const res = await apiRequest<{ contact: ContactRow }>(`/admin/contacts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'resolved', adminReply: replyDrafts[id] || '' }),
      });
      setContacts((prev) => prev.map((c) => (c._id === id ? res.contact : c)));
      setBanner(`Ticket ${res.contact.ticketCode} resolved.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Update failed');
    }
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChallengeTitle.trim()) return;
    try {
      const res = await apiRequest<{ challenge: ChallengeRow }>('/admin/challenges', {
        method: 'POST',
        body: JSON.stringify({
          title: newChallengeTitle,
          domain: newChallengeDomain,
          difficulty: newChallengeDifficulty,
          maxScore: newChallengeDifficulty === 'Hard' ? 60 : newChallengeDifficulty === 'Medium' ? 35 : 20,
          shortDescription: `Practice ${newChallengeDomain.toUpperCase()} fundamentals with ${newChallengeTitle}.`,
          promptMarkdown: `### ${newChallengeTitle}\nSolve the prompt cleanly using optimal time and space complexity.`,
          supportedLanguages: [newChallengeDomain === 'sql' ? 'sql' : 'javascript'],
          starterCode: { [newChallengeDomain === 'sql' ? 'sql' : 'javascript']: '-- Write your solution here' },
          hints: ['Inspect edge cases and null inputs first.'],
        }),
      });
      setChallenges((prev) => [res.challenge, ...prev]);
      setNewChallengeTitle('');
      setBanner(`Added Arena challenge "${res.challenge.title}".`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Create challenge failed');
    }
  };

  const handleDeleteChallenge = async (id: string) => {
    try {
      await apiRequest(`/admin/challenges/${id}`, { method: 'DELETE' });
      setChallenges((prev) => prev.filter((c) => c._id !== id));
      setBanner('Challenge deleted.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--accent-sage)]">Support & Curriculum</p>
        <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Support Desk & Arena Content</h1>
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

      {/* Nodemailer System Updates & Skill-Matched Job Digest Center */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleBroadcastSystemUpdate} className="lg:col-span-6 spark-card p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Mail className="h-4 w-4 text-[var(--accent-sage)]" />
              <span>Nodemailer System Updates & Job Alerts</span>
            </div>
            <button
              type="button"
              disabled={sendingMail}
              onClick={() => void handleSendAllJobDigests()}
              className="px-3 py-1.5 text-[11px] font-semibold spark-pill-ghost cursor-pointer disabled:opacity-50"
            >
              Send Skill-Matched Job Digests
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={updateHeadline}
              onChange={(e) => setUpdateHeadline(e.target.value)}
              placeholder="Update headline (e.g. New AI Agents & SQL Tracks)"
              className="sm:col-span-2 px-3 py-2 rounded-xl text-xs spark-input"
            />
            <select
              value={updateAudience}
              onChange={(e) => setUpdateAudience(e.target.value as 'all_opted_in' | 'pro_and_team')}
              className="px-3 py-2 rounded-xl text-xs spark-input"
            >
              <option value="all_opted_in">All Opted-In Users</option>
              <option value="pro_and_team">Pro & Team Only</option>
            </select>
          </div>

          <textarea
            rows={3}
            required
            value={updateMessage}
            onChange={(e) => setUpdateMessage(e.target.value)}
            placeholder="Write release notes, new challenges, or platform announcements..."
            className="w-full px-3 py-2 rounded-xl text-xs spark-input"
          />

          <button
            type="submit"
            disabled={sendingMail}
            className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {sendingMail ? 'Sending via Nodemailer...' : 'Broadcast System Update Email'}
          </button>
        </form>

        <div className="lg:col-span-6 spark-card p-6 space-y-3">
          <div className="text-sm font-semibold">Recent Email Delivery Logs ({emailLogs.length})</div>
          <div className="max-h-56 overflow-y-auto divide-y divide-[var(--border-hairline)] clean-scroll text-xs">
            {emailLogs.map((log) => (
              <div key={log._id} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium truncate">{log.subject}</div>
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">
                    To: {log.toEmail} · {log.category}
                  </div>
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[var(--bg-sage)] shrink-0">
                  {log.status}
                </span>
              </div>
            ))}
            {emailLogs.length === 0 && (
              <div className="py-6 text-center text-[var(--text-muted)]">No email dispatches recorded yet.</div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquare className="h-4 w-4 text-[var(--accent-sage)]" />
            <span>Contact Tickets ({contacts.length})</span>
          </div>
          {contacts.map((c) => (
            <div key={c._id} className="spark-card p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">
                  <span className="font-mono px-2 py-0.5 rounded-full bg-[var(--bg-sage)] mr-2">{c.ticketCode}</span>
                  {c.subject}
                </span>
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">{c.status}</span>
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)]">
                {c.name} ({c.email}) · {c.category}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{c.message}</p>
              <div className="flex gap-2 pt-2 border-t border-[var(--border-hairline)]">
                <input
                  type="text"
                  value={replyDrafts[c._id] ?? c.adminReply ?? ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c._id]: e.target.value }))}
                  placeholder="Write admin reply..."
                  className="flex-1 px-3 py-2 rounded-xl text-xs spark-input"
                />
                <button
                  type="button"
                  onClick={() => void handleContactResolve(c._id)}
                  className="px-3.5 py-2 text-xs font-semibold spark-pill-primary cursor-pointer"
                >
                  Resolve
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-6 spark-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Terminal className="h-4 w-4 text-[var(--accent-sage)]" />
            <span>Practice Arena Challenges ({challenges.length})</span>
          </div>

          <form onSubmit={handleCreateChallenge} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={newChallengeTitle}
              onChange={(e) => setNewChallengeTitle(e.target.value)}
              placeholder="New challenge title..."
              className="sm:col-span-2 px-3 py-2 rounded-xl text-xs spark-input"
            />
            <select
              value={newChallengeDomain}
              onChange={(e) => setNewChallengeDomain(e.target.value)}
              className="px-2.5 py-2 rounded-xl text-xs spark-input"
            >
              <option value="sql">sql</option>
              <option value="javascript">javascript</option>
              <option value="python">python</option>
              <option value="algorithms">algorithms</option>
              <option value="system-design">system-design</option>
            </select>
            <button type="submit" className="py-2 px-3 text-xs font-semibold spark-pill-primary cursor-pointer">
              <Plus className="h-3.5 w-3.5 inline mr-1" /> Add
            </button>
          </form>

          <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border-hairline)] clean-scroll">
            {challenges.map((c) => (
              <div key={c._id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-medium">{c.title}</div>
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">
                    {c.domain.toUpperCase()} · {c.difficulty} · {c.maxScore} pts
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteChallenge(c._id)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      apiRequest<{ settings: PlatformSettings }>('/admin/settings'),
      apiRequest<{ logs: AuditLogRow[] }>('/admin/audit-logs'),
    ])
      .then(([s, l]) => {
        setSettings(s.settings);
        setLogs(l.logs);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load settings'));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      const res = await apiRequest<{ settings: PlatformSettings }>('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      setBanner('Global platform controls updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Save failed');
    }
  };

  return (
    <div className="space-y-7">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--accent-sage)]">System Governance</p>
        <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Platform Controls & Security Audit Log</h1>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {settings && (
          <form onSubmit={handleSave} className="lg:col-span-5 spark-card p-6 space-y-4">
            <h2 className="text-sm font-semibold">Global Configuration</h2>

            <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-elevated)]">
              <div>
                <div className="text-xs font-medium">Allow New User Signups</div>
                <div className="text-[11px] text-[var(--text-muted)]">Disable during maintenance windows</div>
              </div>
              <input
                type="checkbox"
                checked={settings.allowRegistrations}
                onChange={(e) => setSettings({ ...settings, allowRegistrations: e.target.checked })}
                className="h-4 w-4 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">Free AI Limit</label>
                <input
                  type="number"
                  value={settings.freeAgentRunsLimit}
                  onChange={(e) => setSettings({ ...settings, freeAgentRunsLimit: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl text-xs spark-input"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">Pro ($/mo)</label>
                <input
                  type="number"
                  value={settings.proMonthlyPriceUsd}
                  onChange={(e) => setSettings({ ...settings, proMonthlyPriceUsd: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl text-xs spark-input"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">Team ($/mo)</label>
                <input
                  type="number"
                  value={settings.teamMonthlyPriceUsd}
                  onChange={(e) => setSettings({ ...settings, teamMonthlyPriceUsd: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl text-xs spark-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">Announcement Banner</label>
              <input
                type="text"
                value={settings.featuredAnnouncement}
                onChange={(e) => setSettings({ ...settings, featuredAnnouncement: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-xs spark-input"
              />
            </div>

            <button type="submit" className="w-full py-2.5 text-xs font-semibold spark-pill-primary cursor-pointer">
              Save Global Settings
            </button>
          </form>
        )}

        <div className="lg:col-span-7 spark-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Shield className="h-4 w-4 text-[var(--accent-sage)]" />
            <span>Security & Admin Audit Log ({logs.length})</span>
          </div>
          <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border-hairline)] clean-scroll">
            {logs.map((log) => (
              <div key={log._id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div>
                  <div className="font-mono font-semibold">{log.action}</div>
                  {log.metadata && (
                    <div className="text-[10px] font-mono text-[var(--text-muted)] truncate max-w-md">
                      {JSON.stringify(log.metadata)}
                    </div>
                  )}
                </div>
                <div className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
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
