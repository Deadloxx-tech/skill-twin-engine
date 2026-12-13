import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Check, CheckCircle2, CreditCard, Sparkles } from 'lucide-react';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api';

interface PlanTier {
  id: 'free' | 'pro' | 'team';
  name: string;
  monthlyUsd: number;
  annualUsd: number;
  description: string;
  features: string[];
}

export function PricingPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<PlanTier[]>([]);
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');
  const [checkoutPlan, setCheckoutPlan] = useState<'pro' | 'team' | null>(null);
  const [provider, setProvider] = useState<'stripe-sim' | 'razorpay-sim'>('stripe-sim');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{ invoiceNumber: string; plan: string; amountCents: number } | null>(null);

  useEffect(() => {
    apiRequest<{ plans: PlanTier[] }>('/billing/plans')
      .then((res) => setPlans(res.plans))
      .catch(() => {});
  }, []);

  const handleSelectPlan = (planId: 'free' | 'pro' | 'team') => {
    if (planId === 'free') {
      navigate(user ? '/studio' : '/register');
      return;
    }
    if (!user) {
      navigate('/register');
      return;
    }
    setError('');
    setReceipt(null);
    setCheckoutPlan(planId);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{
        ok: boolean;
        payment: { invoiceNumber: string; plan: string; amountCents: number };
      }>('/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ plan: checkoutPlan, billingCycle: cycle, provider }),
      });
      setReceipt(res.payment);
      setCheckoutPlan(null);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Checkout failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SiteHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-16 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-[11px] font-mono uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
              Transparent Plans
            </div>
            <h1 className="text-4xl sm:text-5xl font-medium tracking-[-0.03em]">
              Start free. Upgrade for unlimited Agentic AI.
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Every upgrade creates a verified invoice record and activates your Pro or Team workspace immediately.
            </p>
          </div>

          {/* Billing Cycle Toggle */}
          <div className="inline-flex p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] self-start">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                cycle === 'monthly' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle('annual')}
              className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                cycle === 'annual' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              Annual (-20%)
            </button>
          </div>
        </div>

        {receipt && (
          <div className="spark-card p-6 bg-[var(--bg-sage)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-[var(--accent-sage)] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold">
                  Upgrade active · {receipt.plan.toUpperCase()} Plan ({receipt.invoiceNumber})
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Charged ${(receipt.amountCents / 100).toFixed(2)} USD. Unlimited Agentic AI workflows & Mock Interviews are unlocked.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/studio/agents')}
              className="spark-pill-primary px-4 py-2 text-xs font-semibold shrink-0 cursor-pointer"
            >
              Open Agent Studio
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((tier) => {
            const isPro = tier.id === 'pro';
            const price = cycle === 'monthly' ? tier.monthlyUsd : tier.annualUsd;
            const isCurrent = user?.plan === tier.id;

            return (
              <div
                key={tier.id}
                className={`spark-card p-7 flex flex-col justify-between space-y-6 ${
                  isPro ? 'bg-[var(--bg-sage)] border-[var(--accent-sage)]/50' : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-medium">{tier.name}</h2>
                    {isCurrent && (
                      <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-[var(--pill-bg)] text-[var(--pill-fg)]">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-mono font-semibold">${price}</span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {price === 0 ? 'forever' : cycle === 'monthly' ? '/ month' : '/ year'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{tier.description}</p>

                  <ul className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-[var(--text-primary)]">
                        <Check className="h-3.5 w-3.5 text-[var(--accent-sage)] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectPlan(tier.id)}
                  disabled={isCurrent && tier.id !== 'free'}
                  className={`w-full inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                    isPro ? 'spark-pill-primary' : 'spark-pill-ghost'
                  }`}
                >
                  {isCurrent ? 'Current Plan' : tier.id === 'free' ? 'Launch Workspace' : `Choose ${tier.name}`}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Interactive Checkout Drawer Modal */}
        {checkoutPlan && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="w-full max-w-md spark-card p-6 sm:p-7 space-y-5 bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[var(--accent-sage)]" />
                  <h3 className="text-base font-semibold">Complete {checkoutPlan.toUpperCase()} Upgrade</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutPlan(null)}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleCheckout} className="space-y-4">
                <div className="p-3.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Account</span>
                    <span className="font-mono">{user?.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-secondary)]">Billing Cycle</span>
                    <span className="capitalize font-medium">{cycle}</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Payment Rail
                  </label>
                  <select
                    value={provider}
                    onChange={(e) => setProvider(e.target.value as typeof provider)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs spark-input"
                  >
                    <option value="stripe-sim">Stripe Express (Instant Demo Checkout)</option>
                    <option value="razorpay-sim">Razorpay UPI / Card (Instant Demo Checkout)</option>
                  </select>
                </div>

                {error && <div className="text-xs text-red-400">{error}</div>}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Processing invoice...' : 'Confirm & Activate Plan'}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
