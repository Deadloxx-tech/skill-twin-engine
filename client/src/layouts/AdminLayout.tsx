import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Bot,
  Briefcase,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

const ADMIN_NAV = [
  {
    group: 'Executive Intelligence',
    items: [
      { to: '/admin', label: 'Command Overview', icon: LayoutDashboard, end: true },
      { to: '/admin/reports', label: 'Statistics & Reports (W/M/Y)', icon: BarChart3, end: false },
    ],
  },
  {
    group: 'Jobs, Tasks & Interviews',
    items: [
      { to: '/admin/jobs', label: 'Job Postings & Auto Tasks', icon: Briefcase, end: false },
      { to: '/admin/interviews', label: 'Interview System & Records', icon: Bot, end: false },
    ],
  },
  {
    group: 'Accounts & Revenue',
    items: [
      { to: '/admin/users', label: 'User Directory & Records', icon: Users, end: false },
      { to: '/admin/payments', label: 'Payments & Subscriptions', icon: CreditCard, end: false },
    ],
  },
  {
    group: 'Platform Governance',
    items: [
      { to: '/admin/governance', label: 'Support & Arena Content', icon: MessageSquare, end: false },
      { to: '/admin/settings', label: 'Controls & Audit Logs', icon: Settings, end: false },
    ],
  },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const SidebarBody = () => (
    <div className="flex flex-col h-full">
      {/* Dedicated Admin Command Header */}
      <div className="p-4 border-b border-[var(--border-hairline)] space-y-3">
        <BrandLogo to="/admin" badge="ADMIN" size="sm" />
        <div className="px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)] flex items-center justify-between text-[11px] font-mono">
          <span className="flex items-center gap-1.5 text-[var(--accent-sage)]">
            <Activity className="h-3.5 w-3.5" />
            OPS CONSOLE
          </span>
          <span className="text-[10px] text-[var(--text-muted)]">RBAC: ADMIN</span>
        </div>
      </div>

      {/* Operations Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5 clean-scroll">
        {ADMIN_NAV.map((section) => (
          <div key={section.group}>
            <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              {section.group}
            </div>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)] shadow-xs'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Admin Identity Footer */}
      <div className="p-3 border-t border-[var(--border-hairline)] space-y-2">
        <Link
          to="/studio"
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
        >
          <span>Switch to User Studio</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>

        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">{user?.profile.fullName || user?.username}</div>
            <div className="text-[10px] font-mono text-[var(--accent-sage)] truncate">{user?.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Fixed Admin Operations Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] z-30">
        <SidebarBody />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative w-68 max-w-full bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] h-full z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label="Close admin sidebar"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarBody />
          </div>
        </div>
      )}

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Distinct Top Telemetry Header */}
        <header className="sticky top-0 z-20 h-14 bg-[var(--bg-surface)]/95 backdrop-blur border-b border-[var(--border-hairline)] px-4 sm:px-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              aria-label="Open admin navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs font-mono">
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-sage)]" />
              <span className="uppercase tracking-wider text-[var(--text-secondary)]">
                Skill-Twin Command Center
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/admin/reports"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono spark-pill-ghost"
            >
              Reports (W/M/Y)
            </Link>
            <Link
              to="/admin/jobs"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-semibold spark-pill-primary"
            >
              + Post Job / Tasks
            </Link>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-7 py-7 pb-20">
          <Outlet />
        </main>
      </div>

      <ThemeToggle floating />
    </div>
  );
}
