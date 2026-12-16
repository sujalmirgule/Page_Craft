import React from 'react';
import type {
  BlockSchema,
  BreakpointKey,
  NavigationConfig,
  PageSchema,
  PortfolioDocument,
  ThemeConfig,
} from '@pagecraft/types';
import {
  generateResponsiveThemeTokens,
  resolveBlockResponsiveConfig,
  RADIUS_MAP,
} from '@pagecraft/theme-engine';
import { getComponentDefinition } from '../registry';
import { FreeformCanvasRenderer } from './FreeformCanvasRenderer';

export interface BlockFallbackProps {
  reason: 'unsupported' | 'invalid' | 'runtime-error';
  blockType?: string;
  blockId?: string;
  errors?: string[];
}

class BlockErrorBoundary extends React.Component<
  {
    blockId?: string;
    blockType?: string;
    children: React.ReactNode;
  },
  { hasError: boolean }
> {
  constructor(props: { blockId?: string; blockType?: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <DefaultBlockFallback
          reason="runtime-error"
          blockId={this.props.blockId}
          blockType={this.props.blockType}
        />
      );
    }
    return this.props.children;
  }
}

export const DefaultBlockFallback: React.FC<BlockFallbackProps> = ({
  reason,
  blockType,
  blockId,
  errors,
}) => (
  <div
    role="status"
    data-block-status={reason}
    data-block-id={blockId}
    data-block-type={blockType}
    className="border border-amber-700/50 bg-amber-950/30 text-amber-200 rounded-lg p-4 text-xs"
  >
    <p className="font-semibold">
      {reason === 'unsupported'
        ? `Unsupported block type${blockType ? `: "${blockType}"` : ''}`
        : reason === 'invalid'
          ? `Invalid block configuration${blockType ? ` (${blockType})` : ''}`
          : 'Unable to render block'}
    </p>
    {errors && errors.length > 0 && (
      <p className="mt-1 opacity-80">{errors[0]}</p>
    )}
  </div>
);

export interface DynamicBlockRendererProps {
  block: unknown;
  theme?: ThemeConfig;
  breakpoint?: BreakpointKey;
  showHidden?: boolean;
  interactive?: boolean;
  selectedElementPath?: string | null;
  onSelectElement?: (elementPath: string) => void;
  onReorderChild?: (listKey: string, fromIndex: number, toIndex: number) => void;
  showHiddenElements?: boolean;
  renderFallback?: (info: BlockFallbackProps) => React.ReactNode;
}

/**
 * Registry-driven dynamic block renderer.
 * Validates incoming block structure, enforces visibility/styles, and isolates runtime errors.
 */
export const DynamicBlockRenderer: React.FC<DynamicBlockRendererProps> = ({
  block,
  theme,
  breakpoint = 'desktop',
  showHidden = false,
  interactive = false,
  selectedElementPath = null,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
  renderFallback,
}) => {
  const renderSafeFallback = (info: BlockFallbackProps): React.ReactNode =>
    renderFallback ? renderFallback(info) : <DefaultBlockFallback {...info} />;

  if (!block || typeof block !== 'object') {
    return <>{renderSafeFallback({ reason: 'invalid', errors: ['Malformed block payload'] })}</>;
  }

  const candidate = block as Partial<BlockSchema> & Record<string, any>;
  const rawType = typeof candidate.type === 'string' ? candidate.type : undefined;
  const rawId = typeof candidate.id === 'string' ? candidate.id : undefined;

  if (!rawType) {
    return (
      <>
        {renderSafeFallback({
          reason: 'invalid',
          blockId: rawId,
          errors: ['Missing block type'],
        })}
      </>
    );
  }

  const definition = getComponentDefinition(rawType);
  if (!definition) {
    return (
      <>
        {renderSafeFallback({
          reason: 'unsupported',
          blockType: rawType,
          blockId: rawId,
        })}
      </>
    );
  }

  const validation = definition.validation(block);
  if (!validation.valid) {
    return (
      <>
        {renderSafeFallback({
          reason: 'invalid',
          blockType: rawType,
          blockId: rawId,
          errors: validation.errors,
        })}
      </>
    );
  }

  const validBlock = block as BlockSchema;
  const resolvedResponsive = resolveBlockResponsiveConfig(
    validBlock,
    breakpoint,
    definition.responsiveRules.defaultColumns
  );

  if (!resolvedResponsive.visible && !showHidden) {
    return null;
  }

  const BlockComponent = definition.renderer;
  const { paddingTop, paddingBottom, fontSize } = resolvedResponsive;

  const containerStyle: React.CSSProperties = {
    paddingTop: `${paddingTop}px`,
    paddingBottom: `${paddingBottom}px`,
    fontSize,
    backgroundColor: validBlock.styles?.backgroundColor,
    color: validBlock.styles?.textColor,
    textAlign: validBlock.styles?.textAlign,
    borderRadius: validBlock.styles?.borderRadius
      ? RADIUS_MAP[validBlock.styles.borderRadius]
      : undefined,
  };

  return (
    <section
      id={validBlock.id}
      data-block-id={validBlock.id}
      data-block-type={validBlock.type}
      data-block-order={validBlock.order}
      style={containerStyle}
    >
      <div
        className="mx-auto px-6"
        style={{ maxWidth: validBlock.styles?.maxWidth || '1024px' }}
      >
        <BlockErrorBoundary blockId={validBlock.id} blockType={validBlock.type}>
          <BlockComponent
            block={validBlock}
            theme={theme}
            breakpoint={breakpoint}
            interactive={interactive}
            selectedElementPath={selectedElementPath}
            onSelectElement={onSelectElement}
            onReorderChild={onReorderChild}
            showHiddenElements={showHiddenElements ?? interactive}
          />
        </BlockErrorBoundary>
      </div>
    </section>
  );
};

export interface DynamicPageRendererProps {
  page: PageSchema;
  theme?: ThemeConfig;
  breakpoint?: BreakpointKey;
  showHidden?: boolean;
  renderFallback?: (info: BlockFallbackProps) => React.ReactNode;
}

export const DynamicPageRenderer: React.FC<DynamicPageRendererProps> = ({
  page,
  theme,
  breakpoint = 'desktop',
  showHidden = false,
  renderFallback,
}) => {
  const orderedBlocks = [...page.blocks].sort((a, b) => a.order - b.order);
  const freeformElements = Array.isArray(page.freeformElements) ? page.freeformElements : [];

  return (
    <div data-page-id={page.id} data-page-slug={page.slug} data-breakpoint={breakpoint}>
      {orderedBlocks.length === 0 && freeformElements.length === 0 ? (
        <div className="max-w-4xl mx-auto px-6 py-16 text-center text-sm opacity-60">
          This page has no blocks or canvas elements yet.
        </div>
      ) : (
        <>
          {orderedBlocks.map((block, index) => (
            <DynamicBlockRenderer
              key={block?.id || `block-idx-${index}`}
              block={block}
              theme={theme}
              breakpoint={breakpoint}
              showHidden={showHidden}
              renderFallback={renderFallback}
            />
          ))}
          {freeformElements.length > 0 && (
            <FreeformCanvasRenderer
              elements={freeformElements}
              breakpoint={breakpoint}
              theme={theme}
            />
          )}
        </>
      )}
    </div>
  );
};

export interface DynamicPortfolioRendererProps {
  portfolio: PortfolioDocument;
  activePageId?: string;
  breakpoint?: BreakpointKey;
  showHidden?: boolean;
  onNavigatePage?: (pageId: string) => void;
  renderFallback?: (info: BlockFallbackProps) => React.ReactNode;
}

const PortfolioNavbar: React.FC<{
  title: string;
  navigation: NavigationConfig;
  pages: PageSchema[];
  activePageId: string;
  onNavigatePage?: (pageId: string) => void;
}> = ({ title, navigation, pages, activePageId, onNavigatePage }) => {
  if (!navigation.showNavbar) return null;

  const pageMap = new Map(pages.map((p) => [p.id, p]));

  return (
    <nav
      aria-label="Portfolio navigation"
      className={`border-b border-slate-800/40 px-6 py-4 ${navigation.sticky ? 'sticky top-0 z-20 backdrop-blur' : ''}`}
      style={{
        backgroundColor: 'var(--pc-color-surface, #0f172a)',
        color: 'var(--pc-color-text, #f8fafc)',
      }}
    >
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
        <span className="font-bold tracking-tight">{title}</span>
        <ul className="flex flex-wrap items-center gap-4 text-sm">
          {navigation.links.map((link, idx) => {
            const targetPage = pageMap.get(link.pageId);
            if (!targetPage || !targetPage.isVisible) return null;
            const isActive = targetPage.id === activePageId;
            const href = targetPage.isHomePage ? '#/' : `#/${targetPage.slug}`;

            return (
              <li key={`${link.pageId}-${idx}`}>
                <a
                  href={href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={
                    onNavigatePage
                      ? (e) => {
                          e.preventDefault();
                          onNavigatePage(targetPage.id);
                        }
                      : undefined
                  }
                  className="hover:underline underline-offset-4 font-medium"
                  style={{
                    color: isActive
                      ? 'var(--pc-color-primary, #0ea5e9)'
                      : 'var(--pc-color-text, #f8fafc)',
                  }}
                >
                  {link.label}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
};

/**
 * Top-level canonical PortfolioDocument renderer applying theme CSS variables,
 * ID-based navigation resolution, and dynamic page/block rendering.
 */
export const DynamicPortfolioRenderer: React.FC<DynamicPortfolioRendererProps> = ({
  portfolio,
  activePageId,
  breakpoint = 'desktop',
  showHidden = false,
  onNavigatePage,
  renderFallback,
}) => {
  const themeVars = generateResponsiveThemeTokens(portfolio.theme, breakpoint);

  const resolvedPage =
    (activePageId && portfolio.pages.find((p) => p.id === activePageId)) ||
    portfolio.pages.find((p) => p.isHomePage) ||
    portfolio.pages[0];

  return (
    <div
      data-portfolio-slug={portfolio.slug}
      data-schema-version={portfolio.schemaVersion}
      style={{
        ...(themeVars as React.CSSProperties),
        backgroundColor: 'var(--pc-color-bg, #090d16)',
        color: 'var(--pc-color-text, #f8fafc)',
        fontFamily: 'var(--pc-font-family, Inter, sans-serif)',
        minHeight: '100%',
      }}
    >
      {resolvedPage && (
        <PortfolioNavbar
          title={portfolio.title}
          navigation={portfolio.navigation}
          pages={portfolio.pages}
          activePageId={resolvedPage.id}
          onNavigatePage={onNavigatePage}
        />
      )}
      <main>
        {resolvedPage ? (
          <DynamicPageRenderer
            page={resolvedPage}
            theme={portfolio.theme}
            breakpoint={breakpoint}
            showHidden={showHidden}
            renderFallback={renderFallback}
          />
        ) : (
          <div className="max-w-4xl mx-auto px-6 py-16 text-center text-sm opacity-60">
            This portfolio has no pages yet.
          </div>
        )}
      </main>
    </div>
  );
};
