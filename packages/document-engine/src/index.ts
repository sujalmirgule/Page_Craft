import type {
  BlockSchema,
  ElementStyleOverride,
  PageSchema,
  PortfolioDocument,
  ThemeConfig,
} from '@pagecraft/types';

function deepCloneJson<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepCloneJson(item)) as unknown as T;
  }
  const copy: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (val !== undefined) {
      copy[key] = deepCloneJson(val);
    }
  }
  return copy as T;
}

function defaultGenerateId(prefix: 'portfolio' | 'page' | 'block' | 'ff'): string {
  const randomUuid = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID?.();
  if (randomUuid) {
    return `${prefix}-${randomUuid}`;
  }
  const rand = Math.random().toString(16).slice(2, 10);
  return `${prefix}-${Date.now().toString(16)}-${rand}`;
}

export interface ClonePortfolioOptions {
  newPortfolioId?: string;
  slug: string;
  title?: string;
  ownerId?: string;
  workspaceId?: string;
  generateId?: (prefix: 'portfolio' | 'page' | 'block' | 'ff') => string;
  now?: string;
}

/**
 * Pure deep-cloning operation for Portfolio Duplication (FR-10).
 * Assigns independent portfolio, page, and block identities, remaps navigation pageIds,
 * preserves theme/pages/blocks/content, and resets published/custom-domain state.
 */
export function clonePortfolioDocument(
  source: PortfolioDocument,
  options: ClonePortfolioOptions
): PortfolioDocument {
  const genId = options.generateId ?? defaultGenerateId;
  const timestamp = options.now ?? new Date().toISOString();
  const normalizedSlug = options.slug.toLowerCase().trim();
  if (!normalizedSlug) {
    throw new Error('INVALID_SLUG: Target duplicate slug is required');
  }

  const pageIdMap = new Map<string, string>();
  const clonedPages: PageSchema[] = (source.pages || []).map((sourcePage) => {
    const nextPageId = genId('page');
    pageIdMap.set(sourcePage.id, nextPageId);

    const clonedBlocks: BlockSchema[] = normalizeBlockOrder(
      (sourcePage.blocks || []).map((sourceBlock) => {
        const cloned = deepCloneJson(sourceBlock);
        return {
          ...cloned,
          id: genId('block'),
        };
      })
    );

    const freeformIdMap = new Map<string, string>();
    const rawFreeform = Array.isArray((sourcePage as any).freeformElements)
      ? (sourcePage as any).freeformElements
      : [];
    rawFreeform.forEach((el: any) => {
      if (el?.id) freeformIdMap.set(el.id, genId('ff'));
    });
    const clonedFreeform = rawFreeform.map((el: any) => {
      const clonedEl = deepCloneJson(el);
      return {
        ...clonedEl,
        id: freeformIdMap.get(el.id) ?? genId('ff'),
        parentId: el.parentId && freeformIdMap.has(el.parentId) ? freeformIdMap.get(el.parentId) : null,
      };
    });

    return {
      id: nextPageId,
      slug: sourcePage.slug,
      title: sourcePage.title,
      isHomePage: Boolean(sourcePage.isHomePage),
      isVisible: sourcePage.isVisible ?? true,
      ...(sourcePage.seoDescription !== undefined ? { seoDescription: sourcePage.seoDescription } : {}),
      ...((sourcePage as any).editorMode ? { editorMode: (sourcePage as any).editorMode } : {}),
      ...(clonedFreeform.length > 0 ? { freeformElements: clonedFreeform } : {}),
      blocks: clonedBlocks,
    };
  });

  const remappedLinks = (source.navigation?.links || [])
    .filter((link) => pageIdMap.has(link.pageId))
    .map((link) => ({
      label: link.label,
      pageId: pageIdMap.get(link.pageId)!,
    }));

  const rawTitle = options.title !== undefined ? options.title.trim() : `${source.title} (Copy)`;
  const nextTitle = (rawTitle || `${source.title} (Copy)`).slice(0, 120);

  return {
    id: options.newPortfolioId ?? genId('portfolio'),
    schemaVersion: source.schemaVersion,
    ownerId: options.ownerId ?? source.ownerId,
    workspaceId: options.workspaceId ?? source.workspaceId,
    slug: normalizedSlug,
    title: nextTitle,
    ...(source.editorMode !== undefined ? { editorMode: source.editorMode } : {}),
    ...(Array.isArray(source.localComponents) && source.localComponents.length > 0
      ? { localComponents: deepCloneJson(source.localComponents) }
      : {}),
    isPublished: false,
    settings: deepCloneJson(source.settings ?? { allowSearchIndexing: true }),
    seo: deepCloneJson(source.seo ?? { metaTitle: '', metaDescription: '' }),
    theme: deepCloneJson(source.theme),
    navigation: {
      showNavbar: source.navigation?.showNavbar ?? true,
      sticky: source.navigation?.sticky ?? true,
      links: remappedLinks,
    },
    pages: clonedPages,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

/**
 * Pure theme application helper: replaces only the document theme while leaving
 * all pages, blocks, content, navigation, SEO, settings, and slug completely untouched.
 */
export function applyThemeToPortfolioDocument(
  source: PortfolioDocument,
  nextTheme: ThemeConfig,
  updatedAt?: string
): PortfolioDocument {
  return {
    ...source,
    theme: deepCloneJson(nextTheme),
    updatedAt: updatedAt ?? new Date().toISOString(),
  };
}

/**
 * Normalizes `order` properties sequentially (0, 1, 2, ...) without mutating inputs
 */
export function normalizeBlockOrder<T extends { order: number }>(items: readonly T[]): T[] {
  return items.map((item, index) => ({
    ...item,
    order: index,
  }));
}

/**
 * Implements deterministic drag-and-drop block reordering
 * Updates `order` properties sequentially (0, 1, 2, ...)
 */
export function reorderBlocks<T extends { id: string; order: number }>(
  items: readonly T[],
  startIndex: number,
  endIndex: number
): T[] {
  if (startIndex < 0 || startIndex >= items.length || endIndex < 0 || endIndex >= items.length) {
    return Array.from(items);
  }

  const result = Array.from(items);
  const [removed] = result.splice(startIndex, 1);
  result.splice(endIndex, 0, removed);

  return normalizeBlockOrder(result);
}

/**
 * Reorders blocks deterministically using an explicit ordered list of block IDs.
 * Rejects count mismatches, duplicate IDs, and missing/foreign block IDs.
 */
export function reorderBlocksByIds<T extends { id: string; order: number }>(
  items: readonly T[],
  blockIds: readonly string[]
): T[] {
  if (blockIds.length !== items.length) {
    throw new Error('INVALID_ORDER_PAYLOAD: Block IDs count must match existing page blocks count');
  }

  const uniqueIds = new Set(blockIds);
  if (uniqueIds.size !== blockIds.length) {
    throw new Error('DUPLICATE_BLOCK_IDS: Duplicate block IDs in reorder payload');
  }

  const itemMap = new Map(items.map((item) => [item.id, item]));
  const reordered: T[] = [];

  for (const id of blockIds) {
    const found = itemMap.get(id);
    if (!found) {
      throw new Error(`INVALID_BLOCK_IDS: Block '${id}' does not belong to this page`);
    }
    reordered.push(found);
  }

  return normalizeBlockOrder(reordered);
}

export function findBlock(page: PageSchema, blockId: string): BlockSchema | undefined {
  return page.blocks.find((b) => b.id === blockId);
}

/**
 * Immutably inserts a block into a page at the given index (or appends if omitted)
 * and normalizes block order sequentially. Rejects duplicate block IDs.
 */
export function insertBlockInPage(
  page: PageSchema,
  block: BlockSchema,
  position?: number
): PageSchema {
  if (page.blocks.some((b) => b.id === block.id)) {
    throw new Error(`DUPLICATE_BLOCK_ID: Block '${block.id}' already exists on page '${page.id}'`);
  }

  const nextBlocks = Array.from(page.blocks);
  if (typeof position === 'number' && position >= 0 && position <= nextBlocks.length) {
    nextBlocks.splice(position, 0, block);
  } else {
    nextBlocks.push(block);
  }

  return {
    ...page,
    blocks: normalizeBlockOrder(nextBlocks),
  };
}

export function updateBlockInPage(
  page: PageSchema,
  blockId: string,
  updater: (prev: BlockSchema) => BlockSchema
): PageSchema {
  return {
    ...page,
    blocks: page.blocks.map((b) => (b.id === blockId ? updater(b) : b)),
  };
}

export function removeBlockFromPage(page: PageSchema, blockId: string): PageSchema {
  const filtered = page.blocks.filter((b) => b.id !== blockId);
  return {
    ...page,
    blocks: normalizeBlockOrder(filtered),
  };
}

export function findPageInPortfolio(doc: PortfolioDocument, pageId: string): PageSchema | undefined {
  return doc.pages.find((p) => p.id === pageId);
}

export function updatePageInPortfolio(
  doc: PortfolioDocument,
  pageId: string,
  updater: (prev: PageSchema) => PageSchema
): PortfolioDocument {
  return {
    ...doc,
    pages: doc.pages.map((p) => (p.id === pageId ? updater(p) : p)),
  };
}

export function generateSnapshotFingerprint(doc: PortfolioDocument): string {
  // Simple deterministic structural hash key
  const structuralPayload = {
    schemaVersion: doc.schemaVersion,
    slug: doc.slug,
    pagesCount: doc.pages.length,
    blocks: doc.pages.map(p => p.blocks.map(b => `${b.id}:${b.type}:${b.order}`)),
  };
  return JSON.stringify(structuralPayload);
}

/**
 * Pure immutable array reordering for repeatable child elements inside a block.
 */
export function reorderArrayItems<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Pure immutable duplication of an array item immediately after its source index.
 */
export function duplicateArrayItem<T>(
  items: readonly T[],
  index: number,
  cloneTransform?: (item: T) => T
): T[] {
  if (index < 0 || index >= items.length) {
    return [...items];
  }
  const cloned = deepCloneJson(items[index]);
  const prepared = cloneTransform ? cloneTransform(cloned) : cloned;
  const next = [...items];
  next.splice(index + 1, 0, prepared);
  return next;
}

/**
 * Pure immutable removal of an array item at the specified index.
 */
export function removeArrayItem<T>(items: readonly T[], index: number): T[] {
  if (index < 0 || index >= items.length) {
    return [...items];
  }
  return items.filter((_, i) => i !== index);
}

function cleanStyleOverride(override: ElementStyleOverride): ElementStyleOverride | undefined {
  const cleaned: ElementStyleOverride = {};
  if (override.color) cleaned.color = override.color;
  if (override.fontSize) cleaned.fontSize = override.fontSize;
  if (override.fontWeight) cleaned.fontWeight = override.fontWeight;
  if (override.textAlign) cleaned.textAlign = override.textAlign;
  if (typeof override.marginTop === 'number') cleaned.marginTop = override.marginTop;
  if (typeof override.marginBottom === 'number') cleaned.marginBottom = override.marginBottom;
  if (override.hidden === true) cleaned.hidden = true;
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

/**
 * Pure immutable update/clear of per-element presentation overrides stored separately from content.
 */
export function patchElementStyle(
  elementStyles: Record<string, ElementStyleOverride> | undefined,
  elementPath: string,
  patch: Partial<ElementStyleOverride> | null
): Record<string, ElementStyleOverride> | undefined {
  const next: Record<string, ElementStyleOverride> = { ...(elementStyles || {}) };
  if (patch === null) {
    delete next[elementPath];
    return Object.keys(next).length > 0 ? next : undefined;
  }
  const merged = cleanStyleOverride({ ...(next[elementPath] || {}), ...patch });
  if (merged) {
    next[elementPath] = merged;
  } else {
    delete next[elementPath];
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

function remapPathForArrayMutation(
  path: string,
  containerPath: string,
  indexMapper: (oldIndex: number) => number | null
): string | null {
  const prefix = `${containerPath}.`;
  if (!path.startsWith(prefix)) return path;
  const remainder = path.slice(prefix.length);
  const dotIdx = remainder.indexOf('.');
  const indexSegment = dotIdx === -1 ? remainder : remainder.slice(0, dotIdx);
  if (!/^\d+$/.test(indexSegment)) return path;

  const oldIndex = Number(indexSegment);
  const mappedIndex = indexMapper(oldIndex);
  if (mappedIndex === null) return null;
  const tail = dotIdx === -1 ? '' : remainder.slice(dotIdx);
  return `${containerPath}.${mappedIndex}${tail}`;
}

export function remapSelectedElementPathOnArrayReorder(
  selectedPath: string | null,
  containerPath: string,
  fromIndex: number,
  toIndex: number
): string | null {
  if (!selectedPath) return null;
  return remapPathForArrayMutation(selectedPath, containerPath, (idx) => {
    if (idx === fromIndex) return toIndex;
    if (fromIndex < toIndex && idx > fromIndex && idx <= toIndex) return idx - 1;
    if (fromIndex > toIndex && idx >= toIndex && idx < fromIndex) return idx + 1;
    return idx;
  });
}

export function remapElementStylesOnArrayReorder(
  elementStyles: Record<string, ElementStyleOverride> | undefined,
  containerPath: string,
  fromIndex: number,
  toIndex: number
): Record<string, ElementStyleOverride> | undefined {
  if (!elementStyles || fromIndex === toIndex) return elementStyles;
  const next: Record<string, ElementStyleOverride> = {};
  for (const [key, val] of Object.entries(elementStyles)) {
    const remapped = remapSelectedElementPathOnArrayReorder(key, containerPath, fromIndex, toIndex);
    if (remapped) next[remapped] = val;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

export function remapElementStylesOnArrayRemove(
  elementStyles: Record<string, ElementStyleOverride> | undefined,
  containerPath: string,
  removedIndex: number
): Record<string, ElementStyleOverride> | undefined {
  if (!elementStyles) return elementStyles;
  const next: Record<string, ElementStyleOverride> = {};
  for (const [key, val] of Object.entries(elementStyles)) {
    const remapped = remapPathForArrayMutation(key, containerPath, (idx) => {
      if (idx === removedIndex) return null;
      return idx > removedIndex ? idx - 1 : idx;
    });
    if (remapped) next[remapped] = val;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

export function remapElementStylesOnArrayDuplicate(
  elementStyles: Record<string, ElementStyleOverride> | undefined,
  containerPath: string,
  duplicatedIndex: number
): Record<string, ElementStyleOverride> | undefined {
  if (!elementStyles) return elementStyles;
  const next: Record<string, ElementStyleOverride> = {};
  for (const [key, val] of Object.entries(elementStyles)) {
    const remapped = remapPathForArrayMutation(key, containerPath, (idx) =>
      idx > duplicatedIndex ? idx + 1 : idx
    );
    if (remapped) {
      next[remapped] = val;
    }
    const duplicatedCopy = remapPathForArrayMutation(key, containerPath, (idx) =>
      idx === duplicatedIndex ? duplicatedIndex + 1 : null
    );
    if (duplicatedCopy) {
      next[duplicatedCopy] = deepCloneJson(val);
    }
  }
  return Object.keys(next).length > 0 ? next : undefined;
}
