import type { BlockSchema, PageSchema, PortfolioDocument } from '@pagecraft/types';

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
