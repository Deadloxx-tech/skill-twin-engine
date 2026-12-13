import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowUp, ArrowUpRight, Menu, Shield, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';

const NAV_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/aim', label: 'Our Aim & AI' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/faqs', label: 'FAQs' },
  { to: '/contact', label: 'Contact' },
];

export function SiteHeader() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-[var(--bg-canvas)]/90 backdrop-blur border-b border-[var(--border-hairline)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-7">
          <BrandLogo to="/" />

          <span className="hidden lg:inline-block h-4 w-px bg-[var(--border-hairline)]" />

          <nav className="hidden lg:flex items-center gap-5 text-[13px] font-medium">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `transition-colors ${
                    isActive
                      ? 'text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              {user.role === 'admin' && (
                <Link
                  to="/admin"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium spark-pill-ghost"
                >
                  <Shield className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                  Admin
                </Link>
              )}
              <Link
                to="/studio/agents"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium spark-pill-ghost"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
                AI Agents
              </Link>
              <Link
                to="/studio"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary"
              >
                Open Studio
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                Sign in
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold spark-pill-primary"
              >
                Start free
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-full border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-4 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `px-3.5 py-2.5 rounded-xl text-xs font-medium border transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-sage)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          {!user && (
            <div className="pt-2 flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2.5 text-xs font-medium spark-pill-ghost"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2.5 text-xs font-semibold spark-pill-primary"
              >
                Create account
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { user } = useAuth();
  return (
    <footer className="border-t border-[var(--border-hairline)] pt-14 pb-10 bg-[var(--bg-canvas)]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-12">
          <div className="lg:col-span-5 space-y-3">
            <BrandLogo to="/" />
            <p className="text-xs text-[var(--text-muted)] max-w-xs leading-relaxed">
              An agentic career operating system uniting Skill-Twin resume diagnostics, isolated coding sandboxes, real-time Redis market telemetry, and Anthropic-pattern AI orchestrators.
            </p>
          </div>

          <div className="lg:col-span-2 space-y-2.5 text-xs">
            <div className="text-[var(--text-muted)] font-mono uppercase tracking-wider text-[10px] mb-3">Company</div>
            <Link to="/about" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              About Us <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link to="/aim" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Our Aim & Agentic AI <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link to="/faqs" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              FAQs <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link to="/contact" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Contact <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="lg:col-span-3 space-y-2.5 text-xs">
            <div className="text-[var(--text-muted)] font-mono uppercase tracking-wider text-[10px] mb-3">Platform</div>
            <Link to="/studio" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Career Studio <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link to="/studio/agents" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Agentic AI Lab <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link to="/arena" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Practice Arena <ArrowUpRight className="h-3 w-3" />
            </Link>
            <Link to="/pricing" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Premium Plans <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="lg:col-span-2 space-y-2.5 text-xs">
            <div className="text-[var(--text-muted)] font-mono uppercase tracking-wider text-[10px] mb-3">Access</div>
            {user ? (
              <>
                <Link to="/studio/profile" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  My Profile <ArrowUpRight className="h-3 w-3" />
                </Link>
                {user.role === 'admin' && (
                  <Link to="/admin" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Admin Console <ArrowUpRight className="h-3 w-3" />
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link to="/login" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  Sign in <ArrowUpRight className="h-3 w-3" />
                </Link>
                <Link to="/register" className="flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  Create account <ArrowUpRight className="h-3 w-3" />
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="pt-6 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px] text-[var(--text-muted)] pr-24">
          <span>© {new Date().getFullYear()} Skill-Twin · Engineered with Agentic AI</span>
          <a href="#top" className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">
            Back to top <ArrowUp className="h-3 w-3" />
          </a>
        </div>
      </div>

      <ThemeToggle floating />
    </footer>
  );
}
