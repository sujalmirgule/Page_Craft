import React from 'react';
import type { BreakpointKey, FreeformElement, ThemeConfig } from '@pagecraft/types';

export interface FreeformCanvasRendererProps {
  elements: FreeformElement[];
  breakpoint?: BreakpointKey;
  theme?: ThemeConfig;
  interactive?: boolean;
  selectedElementId?: string | null;
  onSelectElement?: (elementId: string) => void;
  onUpdatePosition?: (elementId: string, pos: { x: number; y: number }) => void;
  showAlignmentGrid?: boolean;
}

function sanitizeSafeUrl(url: unknown): string {
  if (typeof url !== 'string') return '#';
  const trimmed = url.trim();
  if (!trimmed) return '#';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
  } catch {
    if (trimmed.startsWith('/')) return trimmed;
  }
  return '#';
}

function resolveResponsiveStyles(
  el: FreeformElement,
  breakpoint: BreakpointKey
): React.CSSProperties {
  const base = el.styles || {};
  const override = el.responsive?.[breakpoint] || {};
  const merged = { ...base, ...override };

  const style: React.CSSProperties = {
    backgroundColor: merged.backgroundColor,
    color: merged.textColor,
    borderColor: merged.borderColor,
    borderWidth: merged.borderWidth ? `${merged.borderWidth}px` : undefined,
    borderStyle: merged.borderWidth ? 'solid' : undefined,
    borderRadius: merged.borderRadius,
    padding: merged.padding,
    margin: merged.margin,
    fontSize: merged.fontSize,
    fontWeight: merged.fontWeight as any,
    textAlign: merged.textAlign,
    width: merged.width || (el.layoutMode === 'free' ? undefined : '100%'),
    height: merged.height,
    boxShadow:
      merged.shadow === 'sm'
        ? '0 1px 3px rgba(0,0,0,0.08)'
        : merged.shadow === 'md'
          ? '0 6px 20px rgba(0,0,0,0.1)'
          : merged.shadow === 'lg'
            ? '0 14px 36px rgba(0,0,0,0.14)'
            : undefined,
  };

  if (el.layoutMode === 'grid' || el.type === 'grid') {
    const cols =
      breakpoint === 'mobile'
        ? 1
        : breakpoint === 'tablet'
          ? Math.min(merged.columns || 2, 2)
          : merged.columns || 2;
    style.display = 'grid';
    style.gridTemplateColumns = `repeat(${Math.max(1, cols)}, minmax(0, 1fr))`;
    style.gap = merged.gap || '16px';
  } else if (el.layoutMode === 'flex' || el.type === 'flex-layout' || el.type === 'social-links') {
    style.display = 'flex';
    style.flexDirection =
      breakpoint === 'mobile' ? 'column' : merged.flexDirection || 'row';
    style.flexWrap = 'wrap';
    style.alignItems = merged.alignItems || 'center';
    style.justifyContent = merged.justifyContent || 'flex-start';
    style.gap = merged.gap || '12px';
  }

  return style;
}

export const FreeformCanvasRenderer: React.FC<FreeformCanvasRendererProps> = ({
  elements,
  breakpoint = 'desktop',
  interactive = false,
  selectedElementId,
  onSelectElement,
  showAlignmentGrid = false,
}) => {
  if (!Array.isArray(elements) || elements.length === 0) return null;

  const isVisibleAtBp = (el: FreeformElement) => {
    if (!el.visibility) return true;
    return el.visibility[breakpoint] !== false;
  };

  const renderElementNode = (el: FreeformElement, depth = 0): React.ReactNode => {
    if (depth > 4) return null;
    if (!isVisibleAtBp(el) && !interactive) return null;

    const children = elements
      .filter((child) => child.parentId === el.id)
      .sort((a, b) => a.order - b.order);

    const computedStyle = resolveResponsiveStyles(el, breakpoint);
    const isSelected = interactive && selectedElementId === el.id;
    const isFreeDesktop = el.layoutMode === 'free' && breakpoint === 'desktop' && el.position;

    const wrapperStyle: React.CSSProperties = {
      ...computedStyle,
      ...(isFreeDesktop
        ? {
            position: 'relative',
            marginLeft: `${Math.max(0, Math.min(el.position!.x, 320))}px`,
            marginTop: `${Math.max(0, Math.min(el.position!.y, 120))}px`,
            zIndex: el.position!.zIndex ?? 1,
            maxWidth: el.position!.width ? `${el.position!.width}px` : '100%',
          }
        : {}),
      opacity: !isVisibleAtBp(el) ? 0.4 : 1,
    };

    const renderInner = () => {
      const c = el.content || {};
      switch (el.type) {
        case 'heading': {
          const Tag = c.level === 'h1' ? 'h1' : c.level === 'h3' ? 'h3' : 'h2';
          return <Tag className="leading-tight break-words">{c.text || 'Heading'}</Tag>;
        }
        case 'subheading':
          return <h3 className="leading-snug opacity-90 break-words">{c.text || 'Subheading'}</h3>;
        case 'paragraph':
          return <p className="leading-relaxed whitespace-pre-line">{c.text || ''}</p>;
        case 'rich-text':
          return (
            <div className="space-y-1.5">
              {c.title && <h4 className="font-semibold text-base">{c.title}</h4>}
              <div className="whitespace-pre-line leading-relaxed text-sm">{c.body || ''}</div>
            </div>
          );
        case 'badge':
          return <span className="inline-block">{c.text || 'Badge'}</span>;
        case 'button':
          return (
            <a
              href={sanitizeSafeUrl(c.url)}
              onClick={interactive ? (e) => e.preventDefault() : undefined}
              className="inline-flex items-center justify-center rounded-full px-5 py-2 text-xs font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: el.styles?.backgroundColor || '#777B52',
                color: el.styles?.textColor || '#FFF8E8',
              }}
            >
              {c.label || 'Button'}
            </a>
          );
        case 'link':
          return (
            <a
              href={sanitizeSafeUrl(c.url)}
              onClick={interactive ? (e) => e.preventDefault() : undefined}
              className="underline underline-offset-4 hover:opacity-80"
            >
              {c.label || 'Link'}
            </a>
          );
        case 'icon':
          return (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <span>◆</span>
              <span>{c.label || c.iconName || 'Highlight'}</span>
            </span>
          );
        case 'divider':
          return (
            <hr
              style={{
                borderColor: el.styles?.borderColor || '#E7E0D0',
                borderTopWidth: `${Number(c.thickness) || 1}px`,
              }}
            />
          );
        case 'spacer':
          return <div style={{ height: `${Number(c.heightPx) || 24}px` }} aria-hidden="true" />;
        case 'image':
          return c.url ? (
            <figure className="space-y-1">
              <img
                src={sanitizeSafeUrl(c.url)}
                alt={c.alt || 'Image'}
                className="w-full h-auto rounded-xl object-cover"
              />
              {c.caption && <figcaption className="text-xs opacity-70">{c.caption}</figcaption>}
            </figure>
          ) : (
            <div className="rounded-xl border border-dashed border-current/30 p-6 text-center text-xs opacity-60">
              {c.alt || 'Image placeholder (add URL in inspector)'}
            </div>
          );
        case 'image-gallery':
          return (
            <>
              {(c.images || []).map((img: any, idx: number) => (
                <div key={idx} className="rounded-xl border border-current/20 p-3 text-xs">
                  {img.url ? (
                    <img src={sanitizeSafeUrl(img.url)} alt={img.caption || ''} className="w-full h-36 object-cover rounded-lg" />
                  ) : (
                    <div className="h-24 flex items-center justify-center opacity-60 bg-black/5 rounded-lg">
                      {img.caption || `Gallery Slot ${idx + 1}`}
                    </div>
                  )}
                </div>
              ))}
            </>
          );
        case 'video-embed': {
          const safeSrc = sanitizeSafeUrl(c.url);
          return safeSrc !== '#' ? (
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-current/20">
              <iframe
                src={safeSrc}
                title={c.title || 'Embedded video'}
                className="w-full h-full"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-dashed border-current/30 text-xs opacity-70">
              Video embed placeholder ({c.title || 'Set valid https:// embed URL'})
            </div>
          );
        }
        case 'card':
          return (
            <div className="space-y-2">
              <h4 className="font-bold text-base">{c.heading || 'Card Title'}</h4>
              <p className="text-sm opacity-85">{c.body || ''}</p>
              {c.ctaLabel && (
                <span className="inline-block text-xs font-semibold underline">{c.ctaLabel}</span>
              )}
              {children.map((ch) => renderElementNode(ch, depth + 1))}
            </div>
          );
        case 'social-links':
          return (
            <>
              {(c.links || []).map((l: any, idx: number) => (
                <a
                  key={idx}
                  href={sanitizeSafeUrl(l.url)}
                  onClick={interactive ? (e) => e.preventDefault() : undefined}
                  className="px-3 py-1 rounded-full border border-current/25 text-xs font-medium hover:opacity-80"
                >
                  {l.platform || 'Link'}
                </a>
              ))}
            </>
          );
        case 'custom-section':
          return (
            <div className="space-y-2">
              {c.eyebrow && <div className="text-[10px] font-bold uppercase tracking-widest opacity-70">{c.eyebrow}</div>}
              <h3 className="text-lg font-bold">{c.heading || 'Custom Section'}</h3>
              <p className="text-sm opacity-85">{c.body || ''}</p>
              {children.map((ch) => renderElementNode(ch, depth + 1))}
            </div>
          );
        case 'container':
        case 'grid':
        case 'flex-layout':
          return (
            <>
              {children.length === 0 && interactive ? (
                <div className="text-[11px] opacity-55 italic">
                  {el.label || el.type} container (select elements to nest or drop inside)
                </div>
              ) : (
                children.map((ch) => renderElementNode(ch, depth + 1))
              )}
            </>
          );
        case 'pagecraft-block':
        default:
          return (
            <div className="rounded-xl border border-current/20 p-4 text-xs opacity-80">
              {c.label || `Pagecraft Element (${el.type})`}
            </div>
          );
      }
    };

    return (
      <div
        key={el.id}
        data-freeform-id={el.id}
        data-freeform-type={el.type}
        onClick={
          interactive && onSelectElement
            ? (e) => {
                e.stopPropagation();
                onSelectElement(el.id);
              }
            : undefined
        }
        style={wrapperStyle}
        className={`relative transition-all ${
          interactive ? 'cursor-pointer hover:ring-1 hover:ring-[#777B52]/60' : ''
        } ${isSelected ? 'ring-2 ring-[#F4D76B] shadow-md' : ''}`}
      >
        {isSelected && (
          <span className="absolute -top-2.5 left-2 z-20 px-1.5 py-0.5 rounded bg-[#191A16] text-[#F4D76B] text-[9px] font-bold uppercase">
            {el.label || el.type} {el.locked ? '· Locked' : ''}
          </span>
        )}
        {renderInner()}
      </div>
    );
  };

  const rootElements = elements
    .filter((el) => !el.parentId)
    .sort((a, b) => a.order - b.order);

  return (
    <div
      className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-4"
      style={
        showAlignmentGrid && interactive
          ? {
              backgroundImage:
                'linear-gradient(to right, rgba(119,123,82,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(119,123,82,0.08) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }
          : undefined
      }
    >
      {rootElements.map((el) => renderElementNode(el, 0))}
    </div>
  );
};
