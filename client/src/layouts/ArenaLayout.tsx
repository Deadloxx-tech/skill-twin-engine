import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bot, Code2, LogOut, Shield, Sparkles, Trophy } from 'lucide-react';
import { AgentCopilotDrawer } from '../components/AgentCopilotDrawer';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';

export function ArenaLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-40 bg-[var(--bg-canvas)]/90 backdrop-blur border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <BrandLogo to="/arena" badge="Arena" size="sm" />

            <nav className="hidden md:flex items-center gap-1">
              <NavLink
                to="/arena"
                end
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-sage)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`
                }
              >
                <Code2 className="h-3.5 w-3.5" />
                Practice Tracks
              </NavLink>
              <NavLink
                to="/arena/interviews"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-sage)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`
                }
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Mock Interviews
              </NavLink>
              <Link
                to="/studio/agents"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
              >
                <Bot className="h-3.5 w-3.5" />
                Agent Studio
              </Link>
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-mono font-semibold">
              <Trophy className="h-3.5 w-3.5 text-emerald-500" />
              <span>{user?.profile.arenaPoints ?? 0} pts</span>
            </div>

            <Link
              to="/studio"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium spark-pill-ghost"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Studio
            </Link>

            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-full text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        {/* Mobile quick nav bar */}
        <div className="md:hidden border-t border-[var(--border-hairline)] px-4 py-2 flex items-center gap-2 overflow-x-auto text-xs">
          <NavLink
            to="/arena"
            end
            className={({ isActive }) =>
              `px-3 py-1 rounded-full whitespace-nowrap ${
                isActive ? 'bg-[var(--bg-sage)] font-semibold' : 'text-[var(--text-secondary)]'
              }`
            }
          >
            Tracks
          </NavLink>
          <NavLink
            to="/arena/interviews"
            className={({ isActive }) =>
              `px-3 py-1 rounded-full whitespace-nowrap ${
                isActive ? 'bg-[var(--bg-sage)] font-semibold' : 'text-[var(--text-secondary)]'
              }`
            }
          >
            Mock Interviews
          </NavLink>
          <Link to="/studio/agents" className="px-3 py-1 rounded-full whitespace-nowrap text-[var(--text-secondary)]">
            Agent Studio
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full pb-16">
        <Outlet />
      </main>

      <AgentCopilotDrawer />
      <ThemeToggle floating />
    </div>
  );
}
