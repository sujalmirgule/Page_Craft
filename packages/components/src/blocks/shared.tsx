import React from 'react';
import type { BlockSchema, BreakpointKey, ElementStyleOverride } from '@pagecraft/types';

const FONT_SIZE_MAP: Record<NonNullable<ElementStyleOverride['fontSize']>, string> = {
  xs: '0.75rem',
  sm: '0.875rem',
  base: '1rem',
  lg: '1.125rem',
  xl: '1.25rem',
  '2xl': '1.5rem',
  '3xl': '1.875rem',
  '4xl': '2.25rem',
};

const FONT_WEIGHT_MAP: Record<NonNullable<ElementStyleOverride['fontWeight']>, number> = {
  normal: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
};

let activeChildDrag: {
  blockId: string;
  listKey: string;
  fromIndex: number;
} | null = null;

export interface GranularContextProps {
  block: BlockSchema;
  interactive?: boolean;
  selectedElementPath?: string | null;
  onSelectElement?: (elementPath: string) => void;
  onReorderChild?: (listKey: string, fromIndex: number, toIndex: number) => void;
  showHiddenElements?: boolean;
}

export function resolveElementStyle(
  block: BlockSchema,
  elementPath: string,
  showHiddenElements = false
): { hidden: boolean; isHiddenOverride: boolean; style: React.CSSProperties } {
  const override = block.elementStyles?.[elementPath];
  const isHiddenOverride = Boolean(override?.hidden);
  if (isHiddenOverride && !showHiddenElements) {
    return { hidden: true, isHiddenOverride: true, style: {} };
  }

  const style: React.CSSProperties = {};
  if (override?.color) style.color = override.color;
  if (override?.fontSize) style.fontSize = FONT_SIZE_MAP[override.fontSize];
  if (override?.fontWeight) style.fontWeight = FONT_WEIGHT_MAP[override.fontWeight];
  if (override?.textAlign) style.textAlign = override.textAlign;
  if (typeof override?.marginTop === 'number') style.marginTop = `${override.marginTop}px`;
  if (typeof override?.marginBottom === 'number') style.marginBottom = `${override.marginBottom}px`;

  return { hidden: false, isHiddenOverride, style };
}

export function getGranularElementProps(
  ctx: GranularContextProps,
  elementPath: string,
  label: string,
  options?: {
    baseStyle?: React.CSSProperties;
    dragListKey?: string;
    dragIndex?: number;
    isContainer?: boolean;
  }
): {
  hidden: boolean;
  props: React.HTMLAttributes<HTMLElement> & {
    'data-element-path'?: string;
    'data-element-label'?: string;
    'data-element-selected'?: string;
  };
} {
  const { block, interactive, selectedElementPath, onSelectElement, onReorderChild, showHiddenElements } = ctx;
  const { hidden, isHiddenOverride, style: overrideStyle } = resolveElementStyle(
    block,
    elementPath,
    Boolean(showHiddenElements || interactive)
  );

  if (hidden) {
    return { hidden: true, props: {} };
  }

  const isSelected = Boolean(interactive && selectedElementPath === elementPath);
  const mergedStyle: React.CSSProperties = {
    ...(options?.baseStyle || {}),
    ...overrideStyle,
    ...(isHiddenOverride ? { opacity: 0.4 } : {}),
    ...(interactive
      ? {
          cursor: options?.dragListKey && onReorderChild ? 'grab' : 'pointer',
          outline: isSelected
            ? `2px solid ${options?.isContainer ? '#777B52' : '#F4D76B'}`
            : isHiddenOverride
              ? '1px dashed rgba(148, 163, 184, 0.45)'
              : undefined,
          outlineOffset: isSelected ? '2px' : undefined,
          borderRadius: isSelected ? '6px' : undefined,
        }
      : {}),
  };

  if (!interactive) {
    return {
      hidden: false,
      props: {
        style: Object.keys(mergedStyle).length > 0 ? mergedStyle : undefined,
      },
    };
  }

  const dragEnabled = Boolean(options?.dragListKey && typeof options.dragIndex === 'number' && onReorderChild);

  const interactiveProps: React.HTMLAttributes<HTMLElement> & {
    'data-element-path'?: string;
    'data-element-label'?: string;
    'data-element-selected'?: string;
  } = {
    'data-element-path': elementPath,
    'data-element-label': label,
    'data-element-selected': isSelected ? 'true' : undefined,
    title: dragEnabled ? `${label} (Click to edit • Drag to reorder)` : `${label} (Click to edit)`,
    tabIndex: 0,
    draggable: dragEnabled || undefined,
    style: mergedStyle,
    onClick: (e) => {
      e.stopPropagation();
      e.preventDefault();
      onSelectElement?.(elementPath);
    },
    onKeyDown: (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.stopPropagation();
        e.preventDefault();
        onSelectElement?.(elementPath);
      }
    },
    ...(dragEnabled && options?.dragListKey !== undefined && typeof options.dragIndex === 'number'
      ? {
          onDragStart: (e: React.DragEvent<HTMLElement>) => {
            e.stopPropagation();
            activeChildDrag = {
              blockId: block.id,
              listKey: options.dragListKey!,
              fromIndex: options.dragIndex!,
            };
            try {
              e.dataTransfer.setData('text/plain', `${block.id}:${options.dragListKey}:${options.dragIndex}`);
              e.dataTransfer.effectAllowed = 'move';
            } catch {
              // ignore restricted drag environments
            }
          },
          onDragOver: (e: React.DragEvent<HTMLElement>) => {
            if (
              activeChildDrag &&
              activeChildDrag.blockId === block.id &&
              activeChildDrag.listKey === options.dragListKey
            ) {
              e.preventDefault();
              e.stopPropagation();
            }
          },
          onDrop: (e: React.DragEvent<HTMLElement>) => {
            if (
              activeChildDrag &&
              activeChildDrag.blockId === block.id &&
              activeChildDrag.listKey === options.dragListKey
            ) {
              e.preventDefault();
              e.stopPropagation();
              const fromIdx = activeChildDrag.fromIndex;
              activeChildDrag = null;
              if (fromIdx !== options.dragIndex) {
                onReorderChild?.(options.dragListKey!, fromIdx, options.dragIndex!);
              }
            }
          },
          onDragEnd: () => {
            activeChildDrag = null;
          },
        }
      : {}),
  };

  return {
    hidden: false,
    props: interactiveProps,
  };
}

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

  if (/^#[a-zA-Z0-9_-]+$/.test(trimmed)) {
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

export const BlockHeading: React.FC<{
  title?: string;
  ctx?: GranularContextProps;
  elementPath?: string;
  label?: string;
}> = ({ title, ctx, elementPath = 'title', label = 'Section Heading' }) => {
  if (!title) return null;
  if (!ctx) {
    return (
      <h2
        className="text-2xl font-bold tracking-tight mb-5"
        style={{ color: 'var(--pc-color-text, #f8fafc)' }}
      >
        {title}
      </h2>
    );
  }
  const { hidden, props } = getGranularElementProps(ctx, elementPath, label, {
    baseStyle: { color: 'var(--pc-color-text, #f8fafc)' },
  });
  if (hidden) return null;
  return (
    <h2 className="text-2xl font-bold tracking-tight mb-5" {...props}>
      {title}
    </h2>
  );
};

export interface BlockCardProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
  className?: string;
}

export const BlockCard: React.FC<BlockCardProps> = ({
  children,
  className = '',
  style,
  ...rest
}) => (
  <article
    className={`border p-5 ${className}`}
    style={{
      backgroundColor: 'var(--pc-color-surface, #0f172a)',
      borderColor: 'rgba(148, 163, 184, 0.2)',
      borderRadius: 'var(--pc-border-radius, 8px)',
      ...style,
    }}
    {...rest}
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
