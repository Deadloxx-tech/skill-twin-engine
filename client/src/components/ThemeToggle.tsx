import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle({ floating = false }: { floating?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  if (floating) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1 p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-lg backdrop-blur">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to Bright Theme' : 'Switch to Dark Theme'}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5 text-emerald-700" />}
          <span>{isDark ? 'Bright' : 'Dark'}</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to Bright Theme' : 'Switch to Dark Theme'}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] text-xs font-medium transition-colors cursor-pointer"
    >
      {isDark ? (
        <>
          <Sun className="h-3.5 w-3.5 text-amber-300" />
          <span>Bright</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-emerald-700" />
          <span>Dark</span>
        </>
      )}
    </button>
  );
}
