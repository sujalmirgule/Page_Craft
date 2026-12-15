import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as Y from 'yjs';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  pointerWithin,
  type CollisionDetection,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowLeft,
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  Save,
  History,
  Sparkles,
  Github,
  FileDown,
  Globe,
  Plus,
  Trash2,
  Copy,
  ClipboardPaste,
  GripVertical,
  PanelLeft,
  PanelRight,
  Users,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Eye,
  EyeOff,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import type { BlockSchema, BlockType, BreakpointKey, PortfolioDocument } from '@pagecraft/types';
import {
  DynamicBlockRenderer,
  OFFICIAL_COMPONENT_LIST,
} from '@pagecraft/components';
import {
  BREAKPOINT_CONFIG,
  generateResponsiveThemeTokens,
} from '@pagecraft/theme-engine';
import { apiRequest, downloadProtectedBinary, getAccessToken, getRealtimeBaseUrl } from '../lib/api';
import {
  useEditorStore,
  loadLocalDraftRecovery,
  clearLocalDraftRecovery,
} from '../stores/editorStore';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';
import { BlockInspector } from '../components/BlockInspector';
import { VoiceAiAssistant } from '../components/VoiceAiAssistant';
import { downloadClientNormalPdf } from '../lib/pdfExport';

const DraggableLibraryBlock: React.FC<{
  def: (typeof OFFICIAL_COMPONENT_LIST)[number];
  onQuickAdd: () => void;
}> = ({ def, onQuickAdd }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `library:${def.type}`,
    data: { source: 'library', blockType: def.type, label: def.label },
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-testid={`library-block-${def.type}`}
      className={`w-full text-left p-2.5 rounded-xl border border-[#1E2630] bg-[#11161C] hover:border-emerald-500/45 transition-colors flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing ${
        isDragging ? 'opacity-45 ring-1 ring-emerald-400' : ''
      }`}
    >
      <div className="min-w-0 flex items-center gap-2">
        <GripVertical className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white truncate">{def.label}</p>
          <p className="text-[10px] text-slate-400 truncate">{def.description}</p>
        </div>
      </div>
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd();
        }}
        title={`Add ${def.label} block`}
        aria-label={`Add ${def.label} block`}
        className="p-1 rounded-lg hover:bg-emerald-500/15 text-emerald-400 shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

const CanvasDropSlot: React.FC<{
  slotIndex: number;
  active: boolean;
}> = ({ slotIndex, active }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `drop-slot:${slotIndex}`,
    data: { source: 'slot', slotIndex },
  });

  return (
    <div
      ref={setNodeRef}
      data-testid={`canvas-drop-slot-${slotIndex}`}
      className={`transition-all rounded-lg border border-dashed ${
        active
          ? isOver
            ? 'h-8 border-emerald-400 bg-emerald-500/15 flex items-center justify-center text-[11px] text-emerald-300 font-medium'
            : 'h-3 border-emerald-500/35 bg-emerald-500/5'
          : 'h-0 border-transparent overflow-hidden pointer-events-none'
      }`}
    >
      {active && isOver ? `Drop here (position ${slotIndex + 1})` : null}
    </div>
  );
};

const SortableCanvasBlock: React.FC<{
  block: BlockSchema;
  theme: PortfolioDocument['theme'];
  breakpoint: BreakpointKey;
  selected: boolean;
  hasClipboard: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSelect: () => void;
  onCopy: () => void;
  onPasteBelow: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onInlineUpdate: (contentPatch: Record<string, unknown>) => void;
  onToggleHidden: () => void;
  onDelete: () => void;
}> = ({
  block,
  theme,
  breakpoint,
  selected,
  hasClipboard,
  canMoveUp,
  canMoveDown,
  onSelect,
  onCopy,
  onPasteBelow,
  onMoveUp,
  onMoveDown,
  onInlineUpdate,
  onToggleHidden,
  onDelete,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: block.id });
  const [inlineEditing, setInlineEditing] = useState(false);
  const content = ((block as any).content || {}) as Record<string, any>;
  const primaryField =
    block.type === 'hero' || block.type === 'header' ? 'fullName' : 'title';
  const secondaryField =
    block.type === 'hero' || block.type === 'header'
      ? 'headline'
      : block.type === 'rich-text'
        ? 'body'
        : null;

  const [draftPrimary, setDraftPrimary] = useState(String(content[primaryField] ?? ''));
  const [draftSecondary, setDraftSecondary] = useState(
    secondaryField ? String(content[secondaryField] ?? '') : ''
  );

  useEffect(() => {
    setDraftPrimary(String(content[primaryField] ?? ''));
    setDraftSecondary(secondaryField ? String(content[secondaryField] ?? '') : '');
  }, [block.id, content, primaryField, secondaryField]);

  const commitInline = () => {
    const patch: Record<string, unknown> = { [primaryField]: draftPrimary };
    if (secondaryField) patch[secondaryField] = draftSecondary;
    onInlineUpdate(patch);
    setInlineEditing(false);
  };

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-testid={`canvas-block-${block.id}`}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`group relative rounded-xl transition-all ${
        selected
          ? 'ring-2 ring-emerald-400 shadow-lg'
          : 'hover:ring-1 hover:ring-slate-500/60'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3 py-1.5 text-[11px] rounded-t-xl border-b border-slate-800/70 bg-[#11161C]/95 text-slate-300 ${
          selected ? 'opacity-100' : 'opacity-70 group-hover:opacity-100 focus-within:opacity-100'
        } transition-opacity`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label="Drag to reorder block"
            className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-white p-0.5"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono uppercase text-[10px] text-emerald-400 font-semibold">
            {block.type}
          </span>
          {block.hidden && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
              Hidden
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInlineEditing((v) => !v);
            }}
            title="Inline quick edit"
            aria-label="Inline edit block"
            className="p-1 hover:text-emerald-300"
          >
            <Edit3 className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={!canMoveUp}
            onClick={(e) => {
              e.stopPropagation();
              onMoveUp();
            }}
            title="Move block up"
            aria-label="Move block up"
            className="p-1 hover:text-white disabled:opacity-30"
          >
            <ArrowUp className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={!canMoveDown}
            onClick={(e) => {
              e.stopPropagation();
              onMoveDown();
            }}
            title="Move block down"
            aria-label="Move block down"
            className="p-1 hover:text-white disabled:opacity-30"
          >
            <ArrowDown className="w-3 h-3" />
          </button>
          <button type="button" onClick={onCopy} title="Copy block" className="p-1 hover:text-emerald-300">
            <Copy className="w-3 h-3" />
          </button>
          {hasClipboard && (
            <button type="button" onClick={onPasteBelow} title="Paste copied block" className="p-1 hover:text-emerald-300">
              <ClipboardPaste className="w-3 h-3" />
            </button>
          )}
          <button type="button" onClick={onToggleHidden} title="Toggle visibility" className="p-1 hover:text-white">
            {block.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          </button>
          <button type="button" onClick={onDelete} title="Delete block" aria-label="Delete block" className="p-1 hover:text-rose-400">
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {inlineEditing && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-[#0E141B] border-b border-emerald-500/30 p-3 flex flex-wrap items-center gap-2 text-xs"
        >
          <input
            aria-label={`Inline edit ${primaryField}`}
            value={draftPrimary}
            onChange={(e) => setDraftPrimary(e.target.value)}
            placeholder={primaryField}
            className="flex-1 min-w-[140px] rounded-lg border border-[#242D38] bg-[#0A0D10] px-2.5 py-1.5 text-white"
          />
          {secondaryField && (
            <input
              aria-label={`Inline edit ${secondaryField}`}
              value={draftSecondary}
              onChange={(e) => setDraftSecondary(e.target.value)}
              placeholder={secondaryField}
              className="flex-1 min-w-[160px] rounded-lg border border-[#242D38] bg-[#0A0D10] px-2.5 py-1.5 text-white"
            />
          )}
          <button
            type="button"
            onClick={commitInline}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-500 text-[#0A0D10] font-semibold inline-flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            Apply
          </button>
          <button
            type="button"
            onClick={() => setInlineEditing(false)}
            className="p-1.5 rounded-lg border border-[#242D38] text-slate-400 hover:text-white"
            aria-label="Cancel inline edit"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <DynamicBlockRenderer block={block} theme={theme} breakpoint={breakpoint} showHidden />
    </div>
  );
};

export const EditorPage: React.FC = () => {
  const { portfolioId } = useParams<{ portfolioId: string }>();
  const { notify } = useToast();
  const { user } = useAuthStore();
  const {
    portfolio,
    activePageId,
    selectedBlockId,
    breakpoint,
    saveStatus,
    lastSavedAt,
    lastServerUpdatedAt,
    saveError,
    saveConflict,
    past,
    future,
    clipboardBlock,
    peers,
    realtimeConnected,
    loadPortfolio,
    setActivePage,
    setSelectedBlock,
    setBreakpoint,
    setSaveState,
    setSaveConflict,
    resolveSaveConflict,
    setPeers,
    applyRemoteDocument,
    addBlockToActivePage,
    updateBlock,
    removeBlock,
    reorderActivePageBlocks,
    copyBlock,
    pasteBlockToActivePage,
    addPage,
    updatePage,
    deletePage,
    updateNavigation,
    updateTheme,
    undo,
    redo,
  } = useEditorStore();

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [recoveryCandidate, setRecoveryCandidate] = useState<{ savedAt: string; portfolio: PortfolioDocument } | null>(null);
  const [leftTab, setLeftTab] = useState<'blocks' | 'pages' | 'nav'>('blocks');
  const [showLeftDrawer, setShowLeftDrawer] = useState(false);
  const [showRightDrawer, setShowRightDrawer] = useState(false);

  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<any[]>([]);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRole, setAiRole] = useState('Full-Stack Software Engineer');
  const [aiSkills, setAiSkills] = useState('TypeScript, React, Node.js, MongoDB');
  const [aiCritiqueResult, setAiCritiqueResult] = useState<any>(null);

  const [githubOpen, setGithubOpen] = useState(false);
  const [githubUser, setGithubUser] = useState('');
  const [githubRepos, setGithubRepos] = useState<any[]>([]);
  const [githubLoading, setGithubLoading] = useState(false);

  const [newPageTitle, setNewPageTitle] = useState('');
  const [newNavLabel, setNewNavLabel] = useState('');
  const [newNavPageId, setNewNavPageId] = useState('');
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [isDraggingFromLibrary, setIsDraggingFromLibrary] = useState(false);

  const { setNodeRef: setCanvasDropRef, isOver: isCanvasOver } = useDroppable({
    id: 'canvas-drop-zone',
  });

  const yDocRef = useRef<Y.Doc | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  // Initial Portfolio fetch + draft recovery check
  useEffect(() => {
    if (!portfolioId) return;
    let active = true;
    setLoadingInitial(true);

    apiRequest<PortfolioDocument>(`/portfolios/${portfolioId}`)
      .then((doc) => {
        if (!active) return;
        loadPortfolio(doc);
        const draft = loadLocalDraftRecovery(portfolioId);
        if (draft && draft.savedAt && doc.updatedAt && draft.savedAt > doc.updatedAt) {
          setRecoveryCandidate(draft);
        }
      })
      .catch((err: any) => {
        notify('error', 'Failed to open portfolio', err?.message || 'Unable to load document');
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [loadPortfolio, notify, portfolioId]);

  // CRDT Yjs WebSocket collaboration connection
  useEffect(() => {
    if (!portfolioId || !user) return;
    const token = getAccessToken();
    if (!token) return;

    const yDoc = new Y.Doc();
    yDocRef.current = yDoc;
    const wsUrl = `${getRealtimeBaseUrl()}/ws/collaborate/${portfolioId}?token=${encodeURIComponent(token)}&name=${encodeURIComponent(user.name)}`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;
    } catch {
      return;
    }

    const toBase64 = (bytes: Uint8Array) => {
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    };
    const fromBase64 = (b64: string) => {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    };

    const ySharedMap = yDoc.getMap<string>('portfolioJson');

    yDoc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin === 'remote') return;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'crdt-update', updateBase64: toBase64(update) }));
      }
    });

    ws.onopen = () => {
      setPeers([], true);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (msg.type === 'crdt-sync' || msg.type === 'crdt-update') {
          Y.applyUpdate(yDoc, fromBase64(msg.updateBase64), 'remote');
          const serialized = ySharedMap.get('doc');
          if (serialized) {
            const parsed = JSON.parse(serialized);
            if (parsed?.pages) applyRemoteDocument(parsed);
          }
          if (msg.peers) setPeers(msg.peers, true);
        } else if (msg.type === 'presence-update' && Array.isArray(msg.peers)) {
          setPeers(msg.peers, true);
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onclose = () => {
      setPeers([], false);
    };

    return () => {
      ws.close();
      yDoc.destroy();
      yDocRef.current = null;
      wsRef.current = null;
    };
  }, [applyRemoteDocument, portfolioId, setPeers, user]);

  // Broadcast active block selection presence over CRDT WebSocket
  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'presence',
          activePageId,
          activeBlockId: selectedBlockId,
        })
      );
    }
  }, [activePageId, selectedBlockId]);

  // Perform immediate save helper
  const performSave = useCallback(
    async (docToSave: PortfolioDocument, createCheckpoint = false) => {
      if (!portfolioId) return;
      setSaveState('saving');
      try {
        const res = await apiRequest<{ portfolio: PortfolioDocument; savedAt: string }>(
          `/portfolios/${portfolioId}/autosave`,
          {
            method: 'PUT',
            body: {
              title: docToSave.title,
              pages: docToSave.pages,
              navigation: docToSave.navigation,
              theme: docToSave.theme,
              seo: docToSave.seo,
              settings: docToSave.settings,
              createCheckpoint,
              expectedUpdatedAt: lastServerUpdatedAt || docToSave.updatedAt,
            },
          }
        );
        clearLocalDraftRecovery(portfolioId);
        const serverTs = res.portfolio?.updatedAt || res.savedAt || new Date().toISOString();
        setSaveState('saved', null, res.savedAt || serverTs, serverTs);
        setSaveConflict(null);
        if (yDocRef.current) {
          const map = yDocRef.current.getMap<string>('portfolioJson');
          yDocRef.current.transact(() => {
            map.set('doc', JSON.stringify(docToSave));
          }, 'local');
        }
      } catch (err: any) {
        if (err?.code === 'SAVE_CONFLICT' || err?.status === 409) {
          try {
            const latest = await apiRequest<PortfolioDocument>(`/portfolios/${portfolioId}`);
            setSaveConflict({
              serverUpdatedAt: latest.updatedAt || null,
              serverPortfolio: latest,
            });
          } catch {
            // fallback error state below
          }
          setSaveState('error', 'Newer changes were saved elsewhere. Resolve conflict below.');
          notify('error', 'Save conflict detected', 'Reload server version or overwrite draft.');
          return;
        }
        setSaveState('error', err?.message || 'Save failed');
        notify('error', 'Save failed', err?.message || 'Could not persist changes');
      }
    },
    [lastServerUpdatedAt, notify, portfolioId, setSaveConflict, setSaveState]
  );

  // Debounced autosave (1.5s after edit)
  useEffect(() => {
    if (saveStatus !== 'dirty' || !portfolio) return;
    const timer = setTimeout(() => {
      void performSave(portfolio, false);
    }, 1500);
    return () => clearTimeout(timer);
  }, [performSave, portfolio, saveStatus]);

  // Keyboard Undo / Redo bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, undo]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const activePage = useMemo(
    () => portfolio?.pages.find((p) => p.id === activePageId) || portfolio?.pages[0] || null,
    [activePageId, portfolio]
  );

  const sortedBlocks = useMemo(
    () => (activePage ? [...activePage.blocks].sort((a, b) => a.order - b.order) : []),
    [activePage]
  );

  const selectedBlock = useMemo(
    () => sortedBlocks.find((b) => b.id === selectedBlockId) || null,
    [selectedBlockId, sortedBlocks]
  );

  const studioCollisionDetection: CollisionDetection = useCallback((args) => {
    if (String(args.active.id).startsWith('library:')) {
      // Strictly require pointer to be inside canvas or a drop slot when adding from library
      return pointerWithin(args);
    }
    return closestCenter(args);
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    const activeId = String(event.active.id);
    if (activeId.startsWith('library:')) {
      const label = (event.active.data.current as any)?.label || activeId.replace('library:', '');
      setIsDraggingFromLibrary(true);
      setActiveDragLabel(`Add ${label}`);
    } else {
      setIsDraggingFromLibrary(false);
      setActiveDragLabel('Reorder block');
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragLabel(null);
    setIsDraggingFromLibrary(false);
    if (!activePage) return;

    const activeId = String(active.id);
    if (activeId.startsWith('library:')) {
      if (!over) {
        return;
      }
      const blockType = (active.data.current as any)?.blockType as BlockType | undefined;
      if (!blockType) return;

      const overId = String(over.id);
      if (overId.startsWith('drop-slot:')) {
        const slotIdx = Number(overId.replace('drop-slot:', ''));
        addBlockToActivePage(blockType, Number.isFinite(slotIdx) ? slotIdx : undefined);
        setShowLeftDrawer(false);
        return;
      }
      if (overId === 'canvas-drop-zone') {
        addBlockToActivePage(blockType);
        setShowLeftDrawer(false);
        return;
      }
      const targetIdx = sortedBlocks.findIndex((b) => b.id === overId);
      if (targetIdx !== -1) {
        addBlockToActivePage(blockType, targetIdx + 1);
        setShowLeftDrawer(false);
      }
      return;
    }

    if (!over || activeId === String(over.id)) return;
    const ids = sortedBlocks.map((b) => b.id);
    const oldIdx = ids.indexOf(activeId);
    const overId = String(over.id);
    const newIdx = overId.startsWith('drop-slot:')
      ? Math.max(0, Math.min(ids.length - 1, Number(overId.replace('drop-slot:', ''))))
      : ids.indexOf(overId);
    if (oldIdx !== -1 && newIdx !== -1 && oldIdx !== newIdx) {
      reorderActivePageBlocks(arrayMove(ids, oldIdx, newIdx));
    }
  };

  const handleLoadVersions = async () => {
    if (!portfolioId) return;
    setVersionsOpen(true);
    try {
      const list = await apiRequest<any[]>(`/portfolios/${portfolioId}/versions`);
      setVersions(list);
    } catch (err: any) {
      notify('error', 'Could not load version history', err?.message);
    }
  };

  const handleCreateManualVersion = async () => {
    if (!portfolio || !portfolioId) return;
    await performSave(portfolio, true);
    const list = await apiRequest<any[]>(`/portfolios/${portfolioId}/versions`);
    setVersions(list);
    notify('success', 'Snapshot saved', 'Added to your 5-version history.');
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!portfolioId) return;
    try {
      const restored = await apiRequest<PortfolioDocument>(
        `/portfolios/${portfolioId}/versions/${versionId}/restore`,
        { method: 'POST' }
      );
      loadPortfolio(restored);
      setVersionsOpen(false);
      notify('success', 'Version restored', 'Portfolio reverted cleanly to selected snapshot.');
    } catch (err: any) {
      notify('error', 'Restore failed', err?.message);
    }
  };

  const handlePublishToggle = async () => {
    if (!portfolio || !portfolioId) return;
    await performSave(portfolio, false);
    try {
      const endpoint = portfolio.isPublished
        ? `/portfolios/${portfolioId}/unpublish`
        : `/portfolios/${portfolioId}/publish`;
      const res = await apiRequest<{ portfolio: PortfolioDocument; publicUrl?: string }>(endpoint, {
        method: 'POST',
      });
      loadPortfolio(res.portfolio || (res as any));
      notify(
        'success',
        portfolio.isPublished ? 'Portfolio unpublished' : 'Portfolio published!',
        res.publicUrl ? `Live snapshot active at /p/${portfolio.slug}` : undefined
      );
    } catch (err: any) {
      notify('error', 'Publish action failed', err?.message);
    }
  };

  const handleDownloadAtsPdf = async () => {
    if (!portfolio || !portfolioId) return;
    try {
      await performSave(portfolio, false);
      await downloadProtectedBinary(
        `/portfolios/${portfolioId}/export/ats-pdf`,
        `${portfolio.slug}-ats-resume.pdf`
      );
      notify('success', 'ATS PDF downloaded', 'Text-selectable single-column resume generated.');
    } catch (err: any) {
      notify('error', 'ATS PDF export unavailable', err?.message);
    }
  };

  const handleAiAction = async (kind: 'bio' | 'seo' | 'critique') => {
    if (!portfolioId || !portfolio) return;
    setAiLoading(true);
    try {
      await performSave(portfolio, false);
      if (kind === 'bio') {
        const res = await apiRequest<{ headline: string; bioShort: string; aboutParagraphs: string[] }>(
          `/ai/portfolios/${portfolioId}/bio`,
          {
            method: 'POST',
            body: {
              roleTitle: aiRole,
              skills: aiSkills.split(',').map((s) => s.trim()).filter(Boolean),
            },
          }
        );
        const targetHero = activePage?.blocks.find((b) => b.type === 'hero' || b.type === 'header');
        if (targetHero && activePage) {
          updateBlock(activePage.id, targetHero.id, {
            content: { ...(targetHero as any).content, headline: res.headline, bioShort: res.bioShort },
          } as any);
        }
        notify('success', 'Gemini AI applied bio suggestion');
      } else if (kind === 'seo') {
        const res = await apiRequest<{ metaTitle: string; metaDescription: string }>(
          `/ai/portfolios/${portfolioId}/seo`,
          { method: 'POST' }
        );
        useEditorStore.getState().updateSeoAndTitle({ seo: { ...portfolio.seo, ...res } });
        notify('success', 'Gemini SEO updated', res.metaTitle);
      } else {
        const critique = await apiRequest<any>(`/ai/portfolios/${portfolioId}/critique`, { method: 'POST' });
        setAiCritiqueResult(critique);
      }
    } catch (err: any) {
      notify('error', 'Gemini AI unavailable', err?.message);
    } finally {
      setAiLoading(false);
    }
  };

  const handleFetchGitHubRepos = async () => {
    setGithubLoading(true);
    try {
      const res = await apiRequest<{ repos: any[] }>(
        `/github/repos${githubUser ? `?username=${encodeURIComponent(githubUser.trim())}` : ''}`
      );
      setGithubRepos(res.repos || []);
    } catch (err: any) {
      notify('error', 'GitHub fetch failed', err?.message);
    } finally {
      setGithubLoading(false);
    }
  };

  const handleImportGitHubRepo = async (repo: any) => {
    if (!portfolioId || !activePage) return;
    try {
      const res = await apiRequest<{ portfolio: PortfolioDocument }>(
        `/github/portfolios/${portfolioId}/import-projects`,
        {
          method: 'POST',
          body: { pageId: activePage.id, repos: [repo] },
        }
      );
      loadPortfolio(res.portfolio);
      notify('success', 'Repository imported', `Added "${repo.name}" to your Projects block.`);
    } catch (err: any) {
      notify('error', 'Import failed', err?.message);
    }
  };

  const handleAddPage = async () => {
    if (!newPageTitle.trim() || !portfolio) return;
    const id = `page-${Date.now().toString(36)}`;
    const slug = newPageTitle
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '') || `page-${portfolio.pages.length + 1}`;
    addPage({
      id,
      slug,
      title: newPageTitle.trim(),
      isHomePage: false,
      isVisible: true,
      blocks: [],
    });
    setNewPageTitle('');
  };

  if (loadingInitial || !portfolio) {
    return (
      <div className="min-h-screen bg-[#0A0D10] flex items-center justify-center text-slate-300 text-sm gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
        <span>Loading Pagecraft Studio...</span>
      </div>
    );
  }

  const themeVars = generateResponsiveThemeTokens(portfolio.theme, breakpoint);
  const previewMaxWidth =
    breakpoint === 'desktop'
      ? '100%'
      : `${BREAKPOINT_CONFIG[breakpoint].previewWidthPx}px`;

  return (
    <div className="h-screen bg-[#0A0D10] text-slate-100 flex flex-col overflow-hidden">
      {/* Studio Top Toolbar (Tablet & Desktop Accessible NFR-06) */}
      <header className="min-h-14 border-b border-[#1E2630] bg-[#0D1117] px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/dashboard"
            className="p-2 rounded-lg border border-[#1E2630] hover:border-slate-500 text-slate-300"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => setShowLeftDrawer((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-[#1E2630] text-slate-300"
            aria-label="Toggle blocks and pages panel"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <input
            aria-label="Portfolio title"
            value={portfolio.title}
            onChange={(e) => useEditorStore.getState().updateSeoAndTitle({ title: e.target.value })}
            className="bg-transparent border border-transparent hover:border-[#1E2630] focus:border-emerald-500 rounded-lg px-2 py-1 text-xs sm:text-sm font-semibold text-white w-36 sm:w-48 focus:outline-none"
          />
          <span
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
              saveStatus === 'saving'
                ? 'bg-amber-500/15 text-amber-300'
                : saveStatus === 'error'
                  ? 'bg-rose-500/15 text-rose-300'
                  : saveStatus === 'dirty'
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {saveStatus === 'saving' && <Loader2 className="w-3 h-3 animate-spin" />}
            {saveStatus === 'saved' && <CheckCircle2 className="w-3 h-3" />}
            {saveStatus === 'error' && <AlertTriangle className="w-3 h-3" />}
            <span>
              {saveStatus === 'saving'
                ? 'Saving...'
                : saveStatus === 'error'
                  ? 'Save Error'
                  : saveStatus === 'dirty'
                    ? 'Unsaved'
                    : `Saved${lastSavedAt ? '' : ''}`}
            </span>
          </span>
        </div>

        {/* Center Responsive Breakpoint Toggle */}
        <div className="flex items-center gap-1 bg-[#0A0D10] border border-[#1E2630] rounded-lg p-1 shrink-0">
          {[
            { id: 'desktop', icon: Monitor, label: 'Desktop' },
            { id: 'tablet', icon: Tablet, label: 'Tablet' },
            { id: 'mobile', icon: Smartphone, label: 'Mobile' },
          ].map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBreakpoint(b.id as BreakpointKey)}
                title={`${b.label} viewport`}
                className={`p-1.5 rounded-md text-xs ${
                  breakpoint === b.id
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {/* Right Studio Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg border border-[#1E2630] text-[11px] text-slate-300">
            <Users className={`w-3.5 h-3.5 ${realtimeConnected ? 'text-emerald-400' : 'text-slate-500'}`} />
            <span>{Math.max(1, peers.length)}</span>
          </div>

          <button type="button" onClick={undo} disabled={past.length === 0} title="Undo (Ctrl+Z)" className="p-2 rounded-lg border border-[#1E2630] disabled:opacity-40 text-slate-300">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={redo} disabled={future.length === 0} title="Redo (Ctrl+Y)" className="p-2 rounded-lg border border-[#1E2630] disabled:opacity-40 text-slate-300">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => performSave(portfolio, false)} title="Save now" className="p-2 rounded-lg border border-[#1E2630] text-slate-300 hover:text-emerald-300">
            <Save className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={handleLoadVersions} title="Version History (Last 5)" className="p-2 rounded-lg border border-[#1E2630] text-slate-300 hover:text-white">
            <History className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setAiOpen(true)} title="Gemini AI Studio" className="p-2 rounded-lg border border-[#1E2630] text-violet-300 hover:border-violet-500/40">
            <Sparkles className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setGithubOpen(true)} title="Import from GitHub" className="p-2 rounded-lg border border-[#1E2630] text-slate-300 hover:text-white">
            <Github className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => downloadClientNormalPdf(portfolio)} title="Download Normal PDF" className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1E2630] text-[11px] text-slate-200 hover:border-slate-500">
            <FileDown className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button type="button" onClick={handleDownloadAtsPdf} title="Download Server ATS PDF (Pro/Business)" className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#1E2630] text-[11px] text-emerald-300 hover:border-emerald-500/40">
            <span>ATS</span>
          </button>

          <button
            type="button"
            onClick={handlePublishToggle}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              portfolio.isPublished
                ? 'bg-slate-800 text-emerald-300 border border-emerald-500/35'
                : 'bg-emerald-500 hover:bg-emerald-400 text-[#0A0D10]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{portfolio.isPublished ? 'Update Live' : 'Publish'}</span>
          </button>

          {portfolio.isPublished && (
            <Link
              to={`/p/${portfolio.slug}`}
              title="Open published portfolio"
              className="p-2 rounded-lg border border-emerald-500/30 text-emerald-300"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setShowRightDrawer((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-[#1E2630] text-slate-300"
            aria-label="Toggle block inspector panel"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Draft Recovery Banner */}
      {recoveryCandidate && (
        <div className="bg-amber-950/60 border-b border-amber-500/40 px-4 py-2 flex items-center justify-between text-xs text-amber-100">
          <span>
            Recovered unsaved local changes from {new Date(recoveryCandidate.savedAt).toLocaleString()}.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                loadPortfolio(recoveryCandidate.portfolio);
                setSaveState('dirty');
                setRecoveryCandidate(null);
              }}
              className="px-2.5 py-1 rounded bg-amber-500 text-slate-950 font-semibold"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                if (portfolioId) clearLocalDraftRecovery(portfolioId);
                setRecoveryCandidate(null);
              }}
              className="px-2.5 py-1 rounded border border-amber-400/40"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {saveError && (
        <div className="bg-rose-950/50 border-b border-rose-500/40 px-4 py-1.5 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-2">
          <span>Autosave warning: {saveError}</span>
          {saveConflict && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => resolveSaveConflict('reload')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white font-semibold"
              >
                Reload Latest Server Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  resolveSaveConflict('overwrite');
                  if (portfolio) void performSave(portfolio, false);
                }}
                className="px-2.5 py-1 rounded bg-rose-500 text-white font-semibold"
              >
                Overwrite With My Draft
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main 3-Pane Studio Workspace (Tablet Responsive Drawers NFR-06) */}
      <DndContext
        sensors={sensors}
        collisionDetection={studioCollisionDetection}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* Left Sidebar: Block Library / Pages / Navigation */}
        <aside
          className={`${
            showLeftDrawer ? 'absolute inset-y-0 left-0 z-30 flex shadow-2xl' : 'hidden lg:flex'
          } w-64 shrink-0 flex-col border-r border-[#1E2630] bg-[#0D1117]`}
        >
          <div className="grid grid-cols-3 border-b border-[#1E2630] p-1.5 gap-1">
            {(['blocks', 'pages', 'nav'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setLeftTab(t)}
                className={`py-1.5 rounded-lg text-[11px] font-medium capitalize ${
                  leftTab === t ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {leftTab === 'blocks' &&
              OFFICIAL_COMPONENT_LIST.map((def) => (
                <DraggableLibraryBlock
                  key={def.type}
                  def={def}
                  onQuickAdd={() => {
                    addBlockToActivePage(def.type);
                    setShowLeftDrawer(false);
                  }}
                />
              ))}

            {leftTab === 'pages' && (
              <div className="space-y-3">
                <div className="flex gap-1.5">
                  <input
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="New page title"
                    className="flex-1 rounded-lg border border-[#242D38] bg-[#0A0D10] px-2.5 py-1.5 text-xs text-white"
                  />
                  <button type="button" onClick={handleAddPage} className="px-2.5 rounded-lg bg-emerald-500 text-[#0A0D10] text-xs font-semibold">
                    +
                  </button>
                </div>
                {portfolio.pages.map((p) => (
                  <div
                    key={p.id}
                    className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                      activePage?.id === p.id
                        ? 'border-emerald-500/50 bg-emerald-950/20 text-white'
                        : 'border-[#1E2630] bg-[#11161C] text-slate-300'
                    }`}
                    onClick={() => setActivePage(p.id)}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{p.title}</p>
                      <p className="text-[10px] font-mono text-slate-400">/{p.slug || ''}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updatePage(p.id, { isVisible: !p.isVisible });
                        }}
                        title="Toggle page visibility"
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        {p.isVisible === false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      {!p.isHomePage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deletePage(p.id);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {leftTab === 'nav' && (
              <div className="space-y-3">
                <div className="space-y-2 p-2.5 rounded-xl border border-[#1E2630] bg-[#11161C]">
                  <input
                    value={newNavLabel}
                    onChange={(e) => setNewNavLabel(e.target.value)}
                    placeholder="Link label"
                    className="w-full rounded-lg border border-[#242D38] bg-[#0A0D10] px-2.5 py-1.5 text-xs text-white"
                  />
                  <select
                    value={newNavPageId || portfolio.pages[0]?.id || ''}
                    onChange={(e) => setNewNavPageId(e.target.value)}
                    className="w-full rounded-lg border border-[#242D38] bg-[#0A0D10] px-2 py-1.5 text-xs text-slate-200"
                  >
                    {portfolio.pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = newNavPageId || portfolio.pages[0]?.id;
                      if (!newNavLabel.trim() || !targetId) return;
                      updateNavigation({
                        ...portfolio.navigation,
                        links: [...portfolio.navigation.links, { label: newNavLabel.trim(), pageId: targetId }],
                      });
                      setNewNavLabel('');
                    }}
                    className="w-full py-1.5 rounded-lg bg-emerald-500 text-[#0A0D10] text-xs font-semibold"
                  >
                    Add Navbar Link
                  </button>
                </div>

                {portfolio.navigation.links.map((lnk, idx) => (
                  <div key={`${lnk.pageId}-${idx}`} className="flex items-center justify-between p-2 rounded-lg border border-[#1E2630] bg-[#11161C] text-xs">
                    <span>{lnk.label}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateNavigation({
                          ...portfolio.navigation,
                          links: portfolio.navigation.links.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center Interactive DnD Canvas */}
        <section
          className="flex-1 overflow-y-auto bg-[#07090C] p-4 sm:p-8 flex justify-center"
          onClick={() => setSelectedBlock(null)}
        >
          <div
            ref={setCanvasDropRef}
            data-testid="editor-canvas-dropzone"
            className={`w-full transition-all duration-200 rounded-2xl border overflow-hidden shadow-2xl h-fit min-h-[70vh] ${
              isDraggingFromLibrary && isCanvasOver
                ? 'border-emerald-400 ring-2 ring-emerald-400/50'
                : 'border-[#1E2630]'
            }`}
            style={{
              maxWidth: previewMaxWidth,
              ...(themeVars as React.CSSProperties),
              backgroundColor: 'var(--pc-color-bg, #090d16)',
              color: 'var(--pc-color-text, #f8fafc)',
              fontFamily: 'var(--pc-font-family, Inter, sans-serif)',
            }}
          >
            {activePage && sortedBlocks.length > 0 ? (
              <SortableContext items={sortedBlocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                <div className="p-2 sm:p-4 space-y-2">
                  <CanvasDropSlot slotIndex={0} active={isDraggingFromLibrary} />
                  {sortedBlocks.map((block, index) => (
                    <React.Fragment key={block.id}>
                      <SortableCanvasBlock
                        block={block}
                        theme={portfolio.theme}
                        breakpoint={breakpoint}
                        selected={selectedBlockId === block.id}
                        hasClipboard={Boolean(clipboardBlock)}
                        canMoveUp={index > 0}
                        canMoveDown={index < sortedBlocks.length - 1}
                        onSelect={() => setSelectedBlock(block.id)}
                        onCopy={() => {
                          copyBlock(block);
                          notify('info', 'Block copied', 'Ready to paste on any page.');
                        }}
                        onPasteBelow={() => pasteBlockToActivePage()}
                        onMoveUp={() => {
                          if (index > 0) {
                            const ids = sortedBlocks.map((b) => b.id);
                            reorderActivePageBlocks(arrayMove(ids, index, index - 1));
                          }
                        }}
                        onMoveDown={() => {
                          if (index < sortedBlocks.length - 1) {
                            const ids = sortedBlocks.map((b) => b.id);
                            reorderActivePageBlocks(arrayMove(ids, index, index + 1));
                          }
                        }}
                        onInlineUpdate={(patch) =>
                          updateBlock(activePage.id, block.id, {
                            content: { ...((block as any).content || {}), ...patch },
                          } as any)
                        }
                        onToggleHidden={() =>
                          updateBlock(activePage.id, block.id, { hidden: !block.hidden })
                        }
                        onDelete={() => removeBlock(activePage.id, block.id)}
                      />
                      <CanvasDropSlot slotIndex={index + 1} active={isDraggingFromLibrary} />
                    </React.Fragment>
                  ))}
                </div>
              </SortableContext>
            ) : (
              <div className="py-24 px-6 text-center space-y-3">
                <p className="text-sm font-medium opacity-75">This page has no blocks yet.</p>
                <p className="text-xs opacity-50">
                  Drag or click any of the 14 block types from the left library to start building.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right Inspector Panel */}
        <aside
          className={`${
            showRightDrawer ? 'absolute inset-y-0 right-0 z-30 flex shadow-2xl' : 'hidden lg:flex'
          } w-80 shrink-0 flex-col border-l border-[#1E2630] bg-[#0D1117]`}
        >
          <BlockInspector
            block={selectedBlock}
            theme={portfolio.theme}
            breakpoint={breakpoint}
            portfolioId={portfolioId || portfolio.id}
            onUpdateBlock={(patch) => {
              if (activePage && selectedBlock) {
                updateBlock(activePage.id, selectedBlock.id, patch);
              }
            }}
            onUpdateTheme={updateTheme}
          />
        </aside>
      </div>
      <DragOverlay>
        {activeDragLabel ? (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500 text-[#0A0D10] text-xs font-bold shadow-2xl border border-emerald-300">
            {activeDragLabel}
          </div>
        ) : null}
      </DragOverlay>
      </DndContext>

      {/* Version History Modal */}
      {versionsOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Version History (Last 5 Snapshots)</h2>
              <button type="button" onClick={() => setVersionsOpen(false)} className="text-xs text-slate-400">
                Close
              </button>
            </div>
            <button
              type="button"
              onClick={handleCreateManualVersion}
              className="w-full py-2 rounded-xl bg-emerald-500 text-[#0A0D10] text-xs font-semibold"
            >
              Create Checkpoint Now
            </button>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {versions.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">No saved snapshots yet.</p>
              ) : (
                versions.map((v) => (
                  <div key={v._id} className="p-3 rounded-xl border border-[#1E2630] bg-[#0A0D10] flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-white">v{v.versionNumber} — {v.label}</p>
                      <p className="text-[10px] text-slate-400">{new Date(v.createdAt).toLocaleString()}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(v._id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Gemini AI Studio Modal */}
      {aiOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-400" /> Gemini AI Portfolio Assistant
              </h2>
              <button type="button" onClick={() => setAiOpen(false)} className="text-xs text-slate-400">
                Close
              </button>
            </div>
            <div className="space-y-2">
              <input
                value={aiRole}
                onChange={(e) => setAiRole(e.target.value)}
                placeholder="Target Role Title"
                className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
              />
              <input
                value={aiSkills}
                onChange={(e) => setAiSkills(e.target.value)}
                placeholder="Comma-separated core skills"
                className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" disabled={aiLoading} onClick={() => handleAiAction('bio')} className="py-2 rounded-xl bg-violet-500/20 border border-violet-500/30 text-violet-200 text-xs font-medium">
                Generate Bio
              </button>
              <button type="button" disabled={aiLoading} onClick={() => handleAiAction('seo')} className="py-2 rounded-xl bg-violet-500/20 border border-violet-500/30 text-violet-200 text-xs font-medium">
                Optimize SEO
              </button>
              <button type="button" disabled={aiLoading} onClick={() => handleAiAction('critique')} className="py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 text-xs font-medium">
                Critique Site
              </button>
            </div>
            {aiCritiqueResult && (
              <div className="p-3 rounded-xl border border-[#1E2630] bg-[#0A0D10] text-xs space-y-2 max-h-52 overflow-y-auto">
                <p className="font-bold text-emerald-400">Score: {aiCritiqueResult.scoreOutOf100}/100</p>
                <p className="text-slate-300 font-semibold">Recommendations:</p>
                <ul className="list-disc pl-4 space-y-1 text-slate-400">
                  {(aiCritiqueResult.recommendations || []).map((r: string, i: number) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GitHub Repository Import Modal */}
      {githubOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Import Repositories from GitHub</h2>
              <button type="button" onClick={() => setGithubOpen(false)} className="text-xs text-slate-400">
                Close
              </button>
            </div>
            <div className="flex gap-2">
              <input
                value={githubUser}
                onChange={(e) => setGithubUser(e.target.value)}
                placeholder="GitHub username (blank uses linked OAuth account)"
                className="flex-1 rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
              />
              <button type="button" disabled={githubLoading} onClick={handleFetchGitHubRepos} className="px-4 py-2 rounded-xl bg-emerald-500 text-[#0A0D10] text-xs font-semibold">
                {githubLoading ? 'Loading...' : 'Fetch Repos'}
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {githubRepos.map((repo) => (
                <div key={repo.id} className="p-3 rounded-xl border border-[#1E2630] bg-[#0A0D10] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{repo.fullName}</p>
                    <p className="text-[11px] text-slate-400 truncate">{repo.description || 'No description'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleImportGitHubRepo(repo)}
                    className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0"
                  >
                    Import
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <VoiceAiAssistant portfolioId={portfolioId || portfolio.id} />
    </div>
  );
};
