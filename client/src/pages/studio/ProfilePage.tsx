import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CreditCard, Github, Mail, Save, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, apiRequest } from '../../lib/api';

interface MyPayment {
  _id: string;
  invoiceNumber: string;
  plan: string;
  billingCycle: string;
  amountCents: number;
  status: string;
  createdAt: string;
}

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.profile.fullName || '');
  const [headline, setHeadline] = useState(user?.profile.headline || '');
  const [targetRole, setTargetRole] = useState(user?.profile.targetRole || 'Software Engineer');
  const [weeklyHours, setWeeklyHours] = useState(user?.profile.weeklyHours ?? 10);
  const [cgpa, setCgpa] = useState(user?.profile.cgpa ?? 0);
  const [githubUsername, setGithubUsername] = useState(user?.profile.githubUsername || '');
  const [linkedinUrl, setLinkedinUrl] = useState(user?.profile.linkedinUrl || '');
  const [skillsText, setSkillsText] = useState((user?.profile.manualSkills || []).join(', '));

  const [saving, setSaving] = useState(false);
  const [syncingGh, setSyncingGh] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [payments, setPayments] = useState<MyPayment[]>([]);
  const [verifyOtpCode, setVerifyOtpCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);
  const [jobAlerts, setJobAlerts] = useState(user?.emailPreferences?.jobAlerts ?? true);
  const [systemUpdates, setSystemUpdates] = useState(user?.emailPreferences?.systemUpdates ?? true);
  const [digestFrequency, setDigestFrequency] = useState<'instant' | 'daily' | 'weekly'>(
    user?.emailPreferences?.digestFrequency || 'daily'
  );
  const [emailBusy, setEmailBusy] = useState(false);

  useEffect(() => {
    apiRequest<{ payments: MyPayment[] }>('/billing/my-payments')
      .then((res) => setPayments(res.payments))
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const manualSkills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await apiRequest('/studio/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          headline,
          targetRole,
          weeklyHours,
          cgpa,
          githubUsername,
          linkedinUrl,
          manualSkills,
        }),
      });
      await refreshUser();
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  const handleGithubSync = async () => {
    if (!githubUsername.trim()) return;
    setSyncingGh(true);
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ github: { username: string; verifiedSkills: string[]; repoCount: number } }>(
        '/studio/github-sync',
        {
          method: 'POST',
          body: JSON.stringify({ githubInput: githubUsername }),
        }
      );
      setMessage(
        `Synced @${res.github.username} (${res.github.repoCount} repos): detected ${res.github.verifiedSkills.join(', ') || 'no languages'}.`
      );
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'GitHub sync failed');
    } finally {
      setSyncingGh(false);
    }
  };

  const handleSendVerifyOtp = async () => {
    if (!user?.email) return;
    setEmailBusy(true);
    setError('');
    try {
      const res = await apiRequest<{ message: string; devOtpPreview?: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: user.email, purpose: 'verify_email' }),
      });
      setOtpRequested(true);
      setMessage(res.devOtpPreview ? `${res.message} (Preview OTP: ${res.devOtpPreview})` : res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send verification OTP');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleConfirmVerifyOtp = async () => {
    if (!user?.email || verifyOtpCode.length !== 6) return;
    setEmailBusy(true);
    setError('');
    try {
      await apiRequest('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email: user.email, code: verifyOtpCode }),
      });
      setVerifyOtpCode('');
      setOtpRequested(false);
      setMessage('Email verified successfully!');
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Verification failed');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleSaveEmailPrefs = async () => {
    setEmailBusy(true);
    setError('');
    try {
      await apiRequest('/auth/email-preferences', {
        method: 'PATCH',
        body: JSON.stringify({ jobAlerts, systemUpdates, digestFrequency }),
      });
      setMessage('Email alert preferences saved.');
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save email preferences');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleSendMyJobDigest = async () => {
    setEmailBusy(true);
    setError('');
    try {
      const res = await apiRequest<{ matchedCount: number; status: string }>('/auth/send-job-digest-me', {
        method: 'POST',
      });
      setMessage(`Dispatched ${res.matchedCount} skill-matched job listings to ${user?.email} (${res.status}).`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send job digest');
    } finally {
      setEmailBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Identity</p>
        <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Skill Twin Profile</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
          Configure your target role, study budget, GitHub sync, and core skills.
        </p>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-xs flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          {message}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-300">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="spark-card p-6 sm:p-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Email (verified)
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input opacity-60 cursor-not-allowed"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">Target Role</label>
            <input
              type="text"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Weekly Study Hours
            </label>
            <input
              type="number"
              min={1}
              max={80}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">CGPA (0 - 10)</label>
            <input
              type="number"
              step="0.01"
              min={0}
              max={10}
              value={cgpa}
              onChange={(e) => setCgpa(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">Headline</label>
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="e.g. Final-year CS student building distributed Node.js apps"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              GitHub Username or URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={githubUsername}
                onChange={(e) => setGithubUsername(e.target.value)}
                placeholder="username"
                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm spark-input"
              />
              <button
                type="button"
                onClick={() => void handleGithubSync()}
                disabled={syncingGh}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-ghost cursor-pointer"
              >
                <Github className="h-3.5 w-3.5" />
                {syncingGh ? 'Syncing...' : 'Sync'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              LinkedIn Profile URL
            </label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/username"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
            Manual Skills (comma separated)
          </label>
          <textarea
            rows={3}
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="Python, SQL, React, TypeScript, Docker"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Email Verification & Skill-Matched Job Alerts */}
      <div className="spark-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-[var(--accent-sage)]" />
            <div>
              <h2 className="text-sm font-semibold">Email Verification & Skill-Matched Job Alerts</h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {user?.email} ·{' '}
                <span className={user?.emailVerified ? 'text-[var(--accent-sage)] font-semibold' : 'text-amber-400'}>
                  {user?.emailVerified ? 'Verified via OTP' : 'Not verified yet'}
                </span>
              </p>
            </div>
          </div>

          {!user?.emailVerified && (
            <button
              type="button"
              disabled={emailBusy}
              onClick={() => void handleSendVerifyOtp()}
              className="px-4 py-1.5 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-50"
            >
              {otpRequested ? 'Resend OTP' : 'Send Verification OTP'}
            </button>
          )}
        </div>

        {otpRequested && !user?.emailVerified && (
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={verifyOtpCode}
              onChange={(e) => setVerifyOtpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 6-digit OTP"
              className="px-3.5 py-2 rounded-xl text-xs font-mono tracking-widest spark-input"
            />
            <button
              type="button"
              disabled={emailBusy || verifyOtpCode.length !== 6}
              onClick={() => void handleConfirmVerifyOtp()}
              className="px-4 py-2 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-50"
            >
              Verify Email
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-hairline)] text-xs">
          <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-elevated)] cursor-pointer">
            <span>Skill-Matched Jobs</span>
            <input type="checkbox" checked={jobAlerts} onChange={(e) => setJobAlerts(e.target.checked)} />
          </label>
          <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-elevated)] cursor-pointer">
            <span>System Updates</span>
            <input type="checkbox" checked={systemUpdates} onChange={(e) => setSystemUpdates(e.target.checked)} />
          </label>
          <select
            value={digestFrequency}
            onChange={(e) => setDigestFrequency(e.target.value as 'instant' | 'daily' | 'weekly')}
            className="px-3 py-2 rounded-xl text-xs spark-input"
          >
            <option value="instant">Instant (On New Match)</option>
            <option value="daily">Daily Digest</option>
            <option value="weekly">Weekly Summary</option>
          </select>
        </div>

        <div className="flex flex-wrap justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={emailBusy}
            onClick={() => void handleSendMyJobDigest()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium spark-pill-ghost cursor-pointer disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" /> Email Me Matched Jobs Now
          </button>
          <button
            type="button"
            disabled={emailBusy}
            onClick={() => void handleSaveEmailPrefs()}
            className="px-5 py-2 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-50"
          >
            Save Alert Preferences
          </button>
        </div>
      </div>

      {/* Subscription & Invoices */}
      <div className="spark-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-4 w-4 text-[var(--accent-sage)]" />
            <div>
              <h2 className="text-sm font-semibold">
                Current Plan: <span className="uppercase font-mono">{user?.plan || 'free'}</span>
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Agent runs used: {user?.agentRunsUsed ?? 0} · Status: {user?.planStatus || 'active'}
              </p>
            </div>
          </div>
          <Link to="/pricing" className="px-4 py-2 text-xs font-semibold spark-pill-ghost">
            Manage / Upgrade Plan
          </Link>
        </div>

        {payments.length > 0 && (
          <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-2">
            {payments.slice(0, 5).map((p) => (
              <div key={p._id} className="py-2 flex items-center justify-between text-xs">
                <div className="font-mono">
                  {p.invoiceNumber} · <span className="uppercase">{p.plan}</span> ({p.billingCycle})
                </div>
                <div className="font-mono">
                  ${(p.amountCents / 100).toFixed(2)} · <span className="text-[var(--accent-sage)] uppercase">{p.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
