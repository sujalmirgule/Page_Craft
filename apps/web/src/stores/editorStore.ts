import { create } from 'zustand';
import type {
  BlockSchema,
  BreakpointKey,
  ElementStyleOverride,
  PageSchema,
  PortfolioDocument,
  ThemeConfig,
} from '@pagecraft/types';
import {
  duplicateArrayItem,
  normalizeBlockOrder,
  remapElementStylesOnArrayDuplicate,
  remapElementStylesOnArrayRemove,
  remapElementStylesOnArrayReorder,
  remapSelectedElementPathOnArrayReorder,
  removeArrayItem,
  reorderArrayItems,
  reorderBlocksByIds,
  updatePageInPortfolio,
} from '@pagecraft/document-engine';
import { createDefaultBlock } from '@pagecraft/schema';
import type { BlockType } from '@pagecraft/types';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export interface PresencePeer {
  userId: string;
  email: string;
  name?: string;
  color: string;
  activePageId?: string;
  activeBlockId?: string;
}

const MAX_UNDO_STEPS = 30;

function cloneDoc(doc: PortfolioDocument): PortfolioDocument {
  return JSON.parse(JSON.stringify(doc));
}

function draftRecoveryKey(portfolioId: string): string {
  return `pagecraft_draft_recovery_${portfolioId}`;
}

export function saveLocalDraftRecovery(portfolio: PortfolioDocument): void {
  try {
    if (typeof window !== 'undefined' && portfolio.id) {
      window.localStorage.setItem(
        draftRecoveryKey(portfolio.id),
        JSON.stringify({ savedAt: new Date().toISOString(), portfolio })
      );
    }
  } catch {
    // ignore storage quota
  }
}

export function loadLocalDraftRecovery(
  portfolioId: string
): { savedAt: string; portfolio: PortfolioDocument } | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(draftRecoveryKey(portfolioId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLocalDraftRecovery(portfolioId: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(draftRecoveryKey(portfolioId));
    }
  } catch {
    // ignore
  }
}

interface EditorState {
  portfolio: PortfolioDocument | null;
  activePageId: string | null;
  selectedBlockId: string | null;
  selectedElementPath: string | null;
  breakpoint: BreakpointKey;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  lastServerUpdatedAt: string | null;
  saveError: string | null;
  saveConflict: { serverUpdatedAt: string | null; serverPortfolio: PortfolioDocument } | null;
  past: PortfolioDocument[];
  future: PortfolioDocument[];
  clipboardBlock: BlockSchema | null;
  peers: PresencePeer[];
  realtimeConnected: boolean;

  loadPortfolio: (doc: PortfolioDocument) => void;
  setActivePage: (pageId: string) => void;
  setSelectedBlock: (blockId: string | null, elementPath?: string | null) => void;
  setSelectedElement: (elementPath: string | null) => void;
  setBreakpoint: (bp: BreakpointKey) => void;
  setSaveState: (
    status: SaveStatus,
    error?: string | null,
    savedAt?: string | null,
    serverUpdatedAt?: string | null
  ) => void;
  setSaveConflict: (
    conflict: { serverUpdatedAt: string | null; serverPortfolio: PortfolioDocument } | null
  ) => void;
  resolveSaveConflict: (strategy: 'reload' | 'overwrite') => void;
  setPeers: (peers: PresencePeer[], connected?: boolean) => void;
  applyRemoteDocument: (doc: PortfolioDocument) => void;

  commitMutation: (mutator: (prev: PortfolioDocument) => PortfolioDocument) => void;
  undo: () => void;
  redo: () => void;

  addBlockToActivePage: (type: BlockType, position?: number) => void;
  updateBlock: (pageId: string, blockId: string, patch: Partial<BlockSchema>) => void;
  removeBlock: (pageId: string, blockId: string) => void;
  reorderActivePageBlocks: (blockIds: string[]) => void;
  reorderBlockChildList: (
    pageId: string,
    blockId: string,
    listPath: string,
    fromIndex: number,
    toIndex: number
  ) => void;
  duplicateBlockChildItem: (
    pageId: string,
    blockId: string,
    listPath: string,
    index: number
  ) => void;
  removeBlockChildItem: (
    pageId: string,
    blockId: string,
    listPath: string,
    index: number
  ) => void;
  copyBlock: (block: BlockSchema) => void;
  pasteBlockToActivePage: () => void;

  addPage: (page: PageSchema) => void;
  updatePage: (pageId: string, patch: Partial<PageSchema>) => void;
  deletePage: (pageId: string) => void;
  reorderPages: (pageIds: string[]) => void;

  updateNavigation: (nav: PortfolioDocument['navigation']) => void;
  updateTheme: (theme: ThemeConfig) => void;
  updateSeoAndTitle: (patch: { title?: string; seo?: PortfolioDocument['seo']; settings?: PortfolioDocument['settings'] }) => void;
}

function mutateContentArrayAtPath(
  content: Record<string, any>,
  listPath: string,
  transform: (items: any[]) => any[]
): Record<string, any> {
  const parts = listPath.split('.');
  if (parts.length === 1) {
    const key = parts[0];
    const current = Array.isArray(content[key]) ? content[key] : [];
    return { ...content, [key]: transform(current) };
  }
  if (parts.length === 3 && /^\d+$/.test(parts[1])) {
    const [parentKey, idxStr, childKey] = parts;
    const parentIdx = Number(idxStr);
    const parentArr = Array.isArray(content[parentKey]) ? [...content[parentKey]] : [];
    if (!parentArr[parentIdx] || typeof parentArr[parentIdx] !== 'object') return content;
    const subArr = Array.isArray(parentArr[parentIdx][childKey])
      ? parentArr[parentIdx][childKey]
      : [];
    parentArr[parentIdx] = {
      ...parentArr[parentIdx],
      [childKey]: transform(subArr),
    };
    return { ...content, [parentKey]: parentArr };
  }
  return content;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  portfolio: null,
  activePageId: null,
  selectedBlockId: null,
  selectedElementPath: null,
  breakpoint: 'desktop',
  saveStatus: 'idle',
  lastSavedAt: null,
  lastServerUpdatedAt: null,
  saveError: null,
  saveConflict: null,
  past: [],
  future: [],
  clipboardBlock: null,
  peers: [],
  realtimeConnected: false,

  loadPortfolio: (doc) => {
    const normalizedId = (doc as any)._id || doc.id;
    const cleanDoc = cloneDoc({ ...doc, id: normalizedId });
    const home = cleanDoc.pages.find((p) => p.isHomePage) || cleanDoc.pages[0];
    set({
      portfolio: cleanDoc,
      activePageId: home?.id || null,
      selectedBlockId: null,
      selectedElementPath: null,
      saveStatus: 'saved',
      lastSavedAt: cleanDoc.updatedAt || new Date().toISOString(),
      lastServerUpdatedAt: cleanDoc.updatedAt || null,
      saveError: null,
      saveConflict: null,
      past: [],
      future: [],
    });
  },

  setActivePage: (pageId) =>
    set({ activePageId: pageId, selectedBlockId: null, selectedElementPath: null }),
  setSelectedBlock: (blockId, elementPath = null) =>
    set({ selectedBlockId: blockId, selectedElementPath: elementPath }),
  setSelectedElement: (elementPath) => set({ selectedElementPath: elementPath }),
  setBreakpoint: (breakpoint) => set({ breakpoint }),
  setSaveState: (saveStatus, saveError = null, lastSavedAt, serverUpdatedAt) =>
    set((state) => ({
      saveStatus,
      saveError,
      lastSavedAt: lastSavedAt !== undefined ? lastSavedAt : state.lastSavedAt,
      lastServerUpdatedAt:
        serverUpdatedAt !== undefined ? serverUpdatedAt : state.lastServerUpdatedAt,
    })),

  setSaveConflict: (saveConflict) => set({ saveConflict }),

  resolveSaveConflict: (strategy) => {
    const conflict = get().saveConflict;
    if (!conflict) return;
    if (strategy === 'reload') {
      get().loadPortfolio(conflict.serverPortfolio);
      if (conflict.serverPortfolio.id) {
        clearLocalDraftRecovery(conflict.serverPortfolio.id);
      }
      return;
    }
    set({
      lastServerUpdatedAt: conflict.serverUpdatedAt,
      saveConflict: null,
      saveStatus: 'dirty',
      saveError: null,
    });
  },

  setPeers: (peers, connected) =>
    set((state) => ({
      peers,
      realtimeConnected: connected !== undefined ? connected : state.realtimeConnected,
    })),

  applyRemoteDocument: (doc) => {
    const id = (doc as any)._id || doc.id;
    set({ portfolio: cloneDoc({ ...doc, id }) });
  },

  commitMutation: (mutator) => {
    const current = get().portfolio;
    if (!current) return;
    const prevClone = cloneDoc(current);
    const nextDoc = mutator(cloneDoc(current));
    saveLocalDraftRecovery(nextDoc);
    set((state) => ({
      portfolio: nextDoc,
      past: [...state.past.slice(-(MAX_UNDO_STEPS - 1)), prevClone],
      future: [],
      saveStatus: 'dirty',
      saveError: null,
    }));
  },

  undo: () => {
    const { past, portfolio, future } = get();
    if (!portfolio || past.length === 0) return;
    const previous = past[past.length - 1];
    saveLocalDraftRecovery(previous);
    set({
      portfolio: previous,
      past: past.slice(0, -1),
      future: [cloneDoc(portfolio), ...future].slice(0, MAX_UNDO_STEPS),
      saveStatus: 'dirty',
    });
  },

  redo: () => {
    const { future, portfolio, past } = get();
    if (!portfolio || future.length === 0) return;
    const next = future[0];
    saveLocalDraftRecovery(next);
    set({
      portfolio: next,
      past: [...past, cloneDoc(portfolio)].slice(-MAX_UNDO_STEPS),
      future: future.slice(1),
      saveStatus: 'dirty',
    });
  },

  addBlockToActivePage: (type, position) => {
    const { activePageId, portfolio } = get();
    if (!portfolio || !activePageId) return;
    const id = `block-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)}`;
    const newBlock = createDefaultBlock(type, id);

    get().commitMutation((doc) =>
      updatePageInPortfolio(doc, activePageId, (page) => {
        const blocks = [...page.blocks];
        const insertAt =
          typeof position === 'number' && position >= 0 && position <= blocks.length
            ? position
            : blocks.length;
        blocks.splice(insertAt, 0, newBlock);
        return { ...page, blocks: normalizeBlockOrder(blocks) };
      })
    );
    set({ selectedBlockId: id, selectedElementPath: null });
  },

  updateBlock: (pageId, blockId, patch) => {
    get().commitMutation((doc) =>
      updatePageInPortfolio(doc, pageId, (page) => ({
        ...page,
        blocks: page.blocks.map((b) =>
          b.id === blockId ? ({ ...b, ...patch } as BlockSchema) : b
        ),
      }))
    );
  },

  removeBlock: (pageId, blockId) => {
    get().commitMutation((doc) =>
      updatePageInPortfolio(doc, pageId, (page) => ({
        ...page,
        blocks: normalizeBlockOrder(page.blocks.filter((b) => b.id !== blockId)),
      }))
    );
    if (get().selectedBlockId === blockId) {
      set({ selectedBlockId: null, selectedElementPath: null });
    }
  },

  reorderBlockChildList: (pageId, blockId, listPath, fromIndex, toIndex) => {
    if (fromIndex === toIndex) return;
    get().commitMutation((doc) =>
      updatePageInPortfolio(doc, pageId, (page) => ({
        ...page,
        blocks: page.blocks.map((b) => {
          if (b.id !== blockId) return b;
          const nextContent = mutateContentArrayAtPath(
            (b as any).content || {},
            listPath,
            (items) => reorderArrayItems(items, fromIndex, toIndex)
          );
          const nextStyles = remapElementStylesOnArrayReorder(
            b.elementStyles,
            listPath,
            fromIndex,
            toIndex
          );
          return {
            ...b,
            content: nextContent,
            ...(nextStyles ? { elementStyles: nextStyles } : { elementStyles: undefined }),
          } as BlockSchema;
        }),
      }))
    );
    if (get().selectedBlockId === blockId && get().selectedElementPath) {
      set({
        selectedElementPath: remapSelectedElementPathOnArrayReorder(
          get().selectedElementPath,
          listPath,
          fromIndex,
          toIndex
        ),
      });
    }
  },

  duplicateBlockChildItem: (pageId, blockId, listPath, index) => {
    get().commitMutation((doc) =>
      updatePageInPortfolio(doc, pageId, (page) => ({
        ...page,
        blocks: page.blocks.map((b) => {
          if (b.id !== blockId) return b;
          const nextContent = mutateContentArrayAtPath(
            (b as any).content || {},
            listPath,
            (items) =>
              duplicateArrayItem(items, index, (cloned) =>
                cloned && typeof cloned === 'object' && 'id' in cloned
                  ? {
                      ...cloned,
                      id: `item-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now().toString(36)}`,
                    }
                  : cloned
              )
          );
          const nextStyles = remapElementStylesOnArrayDuplicate(b.elementStyles, listPath, index);
          return {
            ...b,
            content: nextContent,
            ...(nextStyles ? { elementStyles: nextStyles } : { elementStyles: undefined }),
          } as BlockSchema;
        }),
      }))
    );
    if (get().selectedBlockId === blockId) {
      set({ selectedElementPath: `${listPath}.${index + 1}` });
    }
  },

  removeBlockChildItem: (pageId, blockId, listPath, index) => {
    get().commitMutation((doc) =>
      updatePageInPortfolio(doc, pageId, (page) => ({
        ...page,
        blocks: page.blocks.map((b) => {
          if (b.id !== blockId) return b;
          const nextContent = mutateContentArrayAtPath(
            (b as any).content || {},
            listPath,
            (items) => removeArrayItem(items, index)
          );
          const nextStyles = remapElementStylesOnArrayRemove(b.elementStyles, listPath, index);
          return {
            ...b,
            content: nextContent,
            ...(nextStyles ? { elementStyles: nextStyles } : { elementStyles: undefined }),
          } as BlockSchema;
        }),
      }))
    );
    if (get().selectedBlockId === blockId && get().selectedElementPath) {
      const currentPath = get().selectedElementPath!;
      const prefix = `${listPath}.${index}`;
      if (currentPath === prefix || currentPath.startsWith(`${prefix}.`)) {
        const parentPath = listPath.includes('.') ? listPath.split('.').slice(0, 2).join('.') : null;
        set({ selectedElementPath: parentPath });
      }
    }
  },

  reorderActivePageBlocks: (blockIds) => {
    const activePageId = get().activePageId;
    if (!activePageId) return;
    get().commitMutation((doc) =>
      updatePageInPortfolio(doc, activePageId, (page) => ({
        ...page,
        blocks: reorderBlocksByIds(page.blocks, blockIds),
      }))
    );
  },

  copyBlock: (block) => {
    set({ clipboardBlock: JSON.parse(JSON.stringify(block)) });
  },

  pasteBlockToActivePage: () => {
    const { clipboardBlock, activePageId } = get();
    if (!clipboardBlock || !activePageId) return;
    const id = `block-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)}`;
    const cloned = { ...JSON.parse(JSON.stringify(clipboardBlock)), id };
    get().commitMutation((doc) =>
      updatePageInPortfolio(doc, activePageId, (page) => ({
        ...page,
        blocks: normalizeBlockOrder([...page.blocks, cloned]),
      }))
    );
    set({ selectedBlockId: id });
  },

  addPage: (page) => {
    get().commitMutation((doc) => ({
      ...doc,
      pages: [...doc.pages, page],
    }));
    set({ activePageId: page.id, selectedBlockId: null });
  },

  updatePage: (pageId, patch) => {
    get().commitMutation((doc) => ({
      ...doc,
      pages: doc.pages.map((p) => (p.id === pageId ? { ...p, ...patch } : p)),
    }));
  },

  deletePage: (pageId) => {
    get().commitMutation((doc) => ({
      ...doc,
      pages: doc.pages.filter((p) => p.id !== pageId),
      navigation: {
        ...doc.navigation,
        links: doc.navigation.links.filter((l) => l.pageId !== pageId),
      },
    }));
    const current = get().portfolio;
    if (get().activePageId === pageId && current?.pages[0]) {
      set({ activePageId: current.pages[0].id, selectedBlockId: null });
    }
  },

  reorderPages: (pageIds) => {
    get().commitMutation((doc) => {
      const map = new Map(doc.pages.map((p) => [p.id, p]));
      return {
        ...doc,
        pages: pageIds.map((id) => map.get(id)!).filter(Boolean),
      };
    });
  },

  updateNavigation: (navigation) => {
    get().commitMutation((doc) => ({ ...doc, navigation }));
  },

  updateTheme: (theme) => {
    get().commitMutation((doc) => ({ ...doc, theme }));
  },

  updateSeoAndTitle: (patch) => {
    get().commitMutation((doc) => ({
      ...doc,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.seo !== undefined ? { seo: patch.seo } : {}),
      ...(patch.settings !== undefined ? { settings: patch.settings } : {}),
    }));
  },
}));
