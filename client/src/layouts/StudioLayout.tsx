import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  BarChart3,
  Bot,
  Clock,
  Code2,
  CreditCard,
  FileSearch,
  LogOut,
  Menu,
  Plus,
  Radio,
  Shield,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AgentCopilotDrawer } from '../components/AgentCopilotDrawer';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

export function StudioLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navSections = [
    {
      heading: 'Benchmark & AI',
      items: [
        { to: '/studio', label: 'Overview', icon: BarChart3, end: true },
        { to: '/studio/analyze', label: 'Skill Analyzer', icon: FileSearch, end: false },
        { to: '/studio/agents', label: 'Agentic AI Lab', icon: Bot, end: false },
        { to: '/studio/market', label: 'Market Pulse', icon: Radio, end: false },
      ],
    },
    {
      heading: 'Growth & Practice',
      items: [
        { to: '/studio/history', label: 'Saved Roadmaps', icon: Clock, end: false },
        { to: '/arena', label: 'Practice Arena', icon: Code2, end: false },
        { to: '/arena/interviews', label: 'Mock Interviews', icon: Sparkles, end: false },
      ],
    },
    {
      heading: 'Identity & Admin',
      items: [
        { to: '/studio/profile', label: 'Skill Profile', icon: UserIcon, end: false },
        { to: '/pricing', label: 'Plans & Billing', icon: CreditCard, end: false },
        ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin Console', icon: Shield, end: false }] : []),
      ],
    },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-[var(--border-hairline)] space-y-3">
        <BrandLogo to="/studio" size="sm" />

        <div className="grid grid-cols-2 p-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-xs font-medium">
          <Link
            to="/studio"
            className="text-center py-1 rounded-full bg-[var(--pill-bg)] text-[var(--pill-fg)]"
          >
            Studio
          </Link>
          <Link
            to="/arena"
            className="text-center py-1 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            Arena
          </Link>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6 clean-scroll">
        {navSections.map((section) => (
          <div key={section.heading}>
            <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              {section.heading}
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
                      `flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[var(--bg-sage)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[var(--border-hairline)]">
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-hairline)]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
              {user?.profile.fullName || user?.username}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] truncate">{user?.profile.targetRole}</div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] z-30">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-full bg-[var(--bg-surface)] border-r border-[var(--border-hairline)] h-full z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="flex-1 md:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-[var(--bg-canvas)]/90 backdrop-blur border-b border-[var(--border-hairline)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-1.5 rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)]"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-mono text-[var(--text-muted)]">Studio · Career Workspace</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/arena"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium spark-pill-ghost"
            >
              Arena <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/studio/analyze"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold spark-pill-primary"
            >
              <Plus className="h-3.5 w-3.5" />
              New Analysis
            </Link>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-7 pb-20">
          <Outlet />
        </main>
      </div>

      <AgentCopilotDrawer />
      <ThemeToggle floating />
    </div>
  );
}
