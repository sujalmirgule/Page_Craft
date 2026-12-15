import React from 'react';
import type { BreakpointKey } from '@pagecraft/types';

/**
 * Restricts rendered links/images to safe protocols to prevent XSS injection
 */
export function sanitizeSafeUrl(rawUrl?: string): string | undefined {
  if (!rawUrl || typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    ) {
      return trimmed;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function resolveGridColumns(
  desktopCols: number,
  breakpoint?: BreakpointKey,
  overrideCols?: { desktop?: number; tablet?: number; mobile?: number }
): number {
  if (breakpoint === 'mobile') return overrideCols?.mobile ?? 1;
  if (breakpoint === 'tablet') return overrideCols?.tablet ?? Math.min(2, desktopCols);
  return overrideCols?.desktop ?? desktopCols;
}

export const BlockHeading: React.FC<{ title?: string }> = ({ title }) => {
  if (!title) return null;
  return (
    <h2
      className="text-2xl font-bold tracking-tight mb-5"
      style={{ color: 'var(--pc-color-text, #f8fafc)' }}
    >
      {title}
    </h2>
  );
};

export const BlockCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <article
    className={`border p-5 ${className}`}
    style={{
      backgroundColor: 'var(--pc-color-surface, #0f172a)',
      borderColor: 'rgba(148, 163, 184, 0.2)',
      borderRadius: 'var(--pc-border-radius, 8px)',
    }}
  >
    {children}
  </article>
);

export const EmptySectionState: React.FC<{ label: string }> = ({ label }) => (
  <p
    className="text-sm opacity-70 italic"
    style={{ color: 'var(--pc-color-secondary, #64748b)' }}
  >
    No {label.toLowerCase()} added yet.
  </p>
);
