import React from 'react';
import { Link } from 'react-router-dom';

interface BrandLogoProps {
  to?: string;
  badge?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandLogo({ to = '/', badge, size = 'md', className = '' }: BrandLogoProps) {
  const iconDim = size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-9 w-9' : 'h-7 w-7';
  const textSize = size === 'sm' ? 'text-[14px]' : size === 'lg' ? 'text-[19px]' : 'text-[16px]';

  const content = (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        className={`${iconDim} relative inline-flex items-center justify-center rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-xs overflow-hidden shrink-0`}
      >
        <svg viewBox="0 0 32 32" fill="none" className="w-[74%] h-[74%]" aria-hidden="true">
          {/* Primary Skill Node Ring */}
          <rect
            x="4.5"
            y="7.5"
            width="14"
            height="14"
            rx="4.5"
            stroke="currentColor"
            strokeWidth="2.1"
            className="text-[var(--text-primary)]"
          />
          {/* Offset Digital Twin Prism */}
          <rect
            x="13.5"
            y="10.5"
            width="14"
            height="14"
            rx="4.5"
            stroke="var(--accent-sage)"
            strokeWidth="2.1"
          />
          {/* Resonance Spark Bridge */}
          <circle cx="16" cy="16" r="2.3" fill="var(--accent-sage)" />
        </svg>
      </span>

      <span className={`${textSize} tracking-[-0.03em] leading-none flex items-baseline`}>
        <span className="font-semibold text-[var(--text-primary)]">skill</span>
        <span className="font-normal text-[var(--text-secondary)]">twin</span>
      </span>

      {badge && (
        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--bg-sage)] border border-[var(--border-hairline)] text-[var(--text-primary)]">
          {badge}
        </span>
      )}
    </span>
  );

  if (!to) return content;
  return (
    <Link to={to} className="inline-flex items-center focus:outline-none">
      {content}
    </Link>
  );
}
