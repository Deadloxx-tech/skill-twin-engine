import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Mail, MessageSquare, ShieldCheck } from 'lucide-react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { ApiError, apiRequest } from '../lib/api';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<'support' | 'enterprise' | 'partnership' | 'feedback'>('support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ticketCode, setTicketCode] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; ticket: { ticketCode: string } }>('/public/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, category, subject, message }),
      });
      setTicketCode(res.ticket.ticketCode);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit inquiry');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SiteHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              Contact & Operations
            </div>
            <h1 className="text-4xl sm:text-5xl font-medium tracking-[-0.03em] leading-[1.06]">
              Talk directly with the Skill-Twin team.
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Whether you are onboarding a university cohort, asking about Agentic AI workflows, or resolving a billing
              question, every submission creates a tracked ticket inside our Admin Console.
            </p>

            <div className="space-y-3 pt-2">
              {[
                { icon: Mail, title: 'Direct Support Desk', sub: 'support@skilltwin.dev · 24h response SLA' },
                { icon: MessageSquare, title: 'University & Team Cohorts', sub: 'Custom benchmarks, seats & Admin analytics' },
                { icon: ShieldCheck, title: 'Security & Privacy', sub: 'Encrypted sessions, zero-XSS tokens, audit logs' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="spark-card p-4 flex items-start gap-3">
                    <div className="h-8 w-8 rounded-lg bg-[var(--bg-sage)] flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4 text-[var(--accent-sage)]" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold">{item.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="spark-card p-6 sm:p-9 bg-[var(--bg-surface)]">
              {ticketCode ? (
                <div className="py-10 text-center space-y-4">
                  <div className="h-12 w-12 mx-auto rounded-full bg-[var(--bg-sage)] flex items-center justify-center">
                    <CheckCircle2 className="h-6 w-6 text-[var(--accent-sage)]" />
                  </div>
                  <h2 className="text-2xl font-medium">Ticket received: {ticketCode}</h2>
                  <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
                    Your message is stored in MongoDB and visible to platform administrators under Support Operations.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTicketCode('')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold spark-pill-primary cursor-pointer"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Aarav Sharma"
                        className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Category</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as typeof category)}
                        className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input"
                      >
                        <option value="support">Technical Support</option>
                        <option value="enterprise">Team / University Cohort</option>
                        <option value="partnership">Partnership</option>
                        <option value="feedback">Product Feedback</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Subject</label>
                      <input
                        type="text"
                        required
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="How can we help?"
                        className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">Message</label>
                    <textarea
                      required
                      rows={5}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share details, goals, or cohort size..."
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input resize-y"
                    />
                  </div>

                  {error && (
                    <div className="px-3.5 py-2.5 rounded-xl text-xs bg-red-500/10 border border-red-500/30 text-red-400">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-60"
                  >
                    {loading ? 'Submitting ticket...' : 'Send Message'}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
