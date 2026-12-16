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
  RefreshCw,
} from 'lucide-react';
import type {
  BlockSchema,
  BlockType,
  BreakpointKey,
  CustomComponentDefinition,
  FreeformElement,
  FreeformElementType,
  PortfolioDocument,
} from '@pagecraft/types';
import {
  DynamicBlockRenderer,
  EXTENDED_COMPONENT_LIST,
  FreeformCanvasRenderer,
  OFFICIAL_COMPONENT_LIST,
} from '@pagecraft/components';
import {
  cloneElementsWithFreshIds,
  createDefaultFreeformElement,
  FREEFORM_ELEMENT_REGISTRY,
} from '@pagecraft/schema';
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
import { FreeformElementInspector } from '../components/FreeformElementInspector';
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
      className={`w-full text-left p-2.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/70 hover:border-[#777B52] hover:bg-[#F5EFE0] transition-colors flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing ${
        isDragging ? 'opacity-45 ring-1 ring-[#777B52]' : ''
      }`}
    >
      <div className="min-w-0 flex items-center gap-2">
        <GripVertical className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#191A16] truncate">{def.label}</p>
          <p className="text-[10px] text-[#615F52] truncate">{def.description}</p>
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
        className="p-1.5 rounded-lg hover:bg-[#F4D76B]/50 text-[#565A38] shrink-0 transition-colors"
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
            ? 'h-8 border-[#777B52] bg-[#F4D76B]/25 flex items-center justify-center text-[11px] text-[#191A16] font-semibold'
            : 'h-3 border-[#777B52]/40 bg-[#F4D76B]/10'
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
  selectedElementPath: string | null;
  hasClipboard: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSelect: () => void;
  onSelectElement: (elementPath: string) => void;
  onReorderChild: (listKey: string, fromIndex: number, toIndex: number) => void;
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
  selectedElementPath,
  hasClipboard,
  canMoveUp,
  canMoveDown,
  onSelect,
  onSelectElement,
  onReorderChild,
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
          ? 'ring-2 ring-[#777B52] shadow-editorial'
          : 'hover:ring-1 hover:ring-[#777B52]/50'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3 py-1.5 text-[11px] rounded-t-xl border-b border-[#2C2D27] bg-[#191A16]/95 text-[#EFE7D4] ${
          selected ? 'opacity-100' : 'opacity-80 group-hover:opacity-100 focus-within:opacity-100'
        } transition-opacity`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label="Drag to reorder block"
            className="cursor-grab active:cursor-grabbing text-[#C8C2B0] hover:text-white p-0.5"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono uppercase text-[10px] text-[#F4D76B] font-semibold tracking-wider">
            {block.type}
          </span>
          {block.hidden && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F4D76B]/20 text-[#F4D76B]">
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
            className="p-1 hover:text-[#F4D76B]"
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
          <button type="button" onClick={onCopy} title="Copy block" className="p-1 hover:text-[#F4D76B]">
            <Copy className="w-3 h-3" />
          </button>
          {hasClipboard && (
            <button type="button" onClick={onPasteBelow} title="Paste copied block" className="p-1 hover:text-[#F4D76B]">
              <ClipboardPaste className="w-3 h-3" />
            </button>
          )}
          <button type="button" onClick={onToggleHidden} title="Toggle visibility" className="p-1 hover:text-white">
            {block.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          </button>
          <button type="button" onClick={onDelete} title="Delete block" aria-label="Delete block" className="p-1 hover:text-rose-300">
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {inlineEditing && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-[#FFFDF7] border-b border-[#E7E0D0] p-3 flex flex-wrap items-center gap-2 text-xs text-[#191A16]"
        >
          <input
            aria-label={`Inline edit ${primaryField}`}
            value={draftPrimary}
            onChange={(e) => setDraftPrimary(e.target.value)}
            placeholder={primaryField}
            className="flex-1 min-w-[140px] rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 px-2.5 py-1.5 text-[#191A16] focus:border-[#777B52] focus:outline-none"
          />
          {secondaryField && (
            <input
              aria-label={`Inline edit ${secondaryField}`}
              value={draftSecondary}
              onChange={(e) => setDraftSecondary(e.target.value)}
              placeholder={secondaryField}
              className="flex-1 min-w-[160px] rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 px-2.5 py-1.5 text-[#191A16] focus:border-[#777B52] focus:outline-none"
            />
          )}
          <button
            type="button"
            onClick={commitInline}
            className="px-3 py-1.5 rounded-lg bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] font-semibold inline-flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            Apply
          </button>
          <button
            type="button"
            onClick={() => setInlineEditing(false)}
            className="p-1.5 rounded-lg border border-[#E7E0D0] text-[#615F52] hover:text-[#191A16]"
            aria-label="Cancel inline edit"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <DynamicBlockRenderer
        block={block}
        theme={theme}
        breakpoint={breakpoint}
        showHidden
        interactive
        selectedElementPath={selected ? selectedElementPath : null}
        onSelectElement={onSelectElement}
        onReorderChild={onReorderChild}
      />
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
    selectedElementPath,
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
    setSelectedElement,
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
    reorderBlockChildList,
    duplicateBlockChildItem,
    removeBlockChildItem,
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
  const [leftTab, setLeftTab] = useState<'blocks' | 'freeform' | 'components' | 'pages' | 'nav'>('blocks');
  const [selectedFreeformId, setSelectedFreeformId] = useState<string | null>(null);
  const [canvasZoom, setCanvasZoom] = useState<number>(100);
  const [snapGridEnabled, setSnapGridEnabled] = useState<boolean>(false);
  const [myComponents, setMyComponents] = useState<CustomComponentDefinition[]>([]);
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

  const [profileSyncOpen, setProfileSyncOpen] = useState(false);
  const [profileSyncDir, setProfileSyncDir] = useState<'profile_to_portfolio' | 'portfolio_to_profile'>('profile_to_portfolio');
  const [profileSyncPreview, setProfileSyncPreview] = useState<any>(null);
  const [profileSyncResolutions, setProfileSyncResolutions] = useState<Record<string, 'keep_target' | 'overwrite_with_source'>>({});
  const [profileSyncEvents, setProfileSyncEvents] = useState<any[]>([]);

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

  // Initial Portfolio fetch + draft recovery check + reusable components
  useEffect(() => {
    if (!portfolioId) return;
    let active = true;
    setLoadingInitial(true);

    apiRequest<CustomComponentDefinition[]>('/components')
      .then((list) => {
        if (active && Array.isArray(list)) setMyComponents(list);
      })
      .catch(() => {
        // Non-blocking: editor still operates if user component library is empty
      });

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
      <div className="min-h-screen bg-[#FFF8E8] flex items-center justify-center text-[#191A16] text-sm gap-2.5">
        <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" />
        <span className="font-medium">Loading Pagecraft Studio...</span>
      </div>
    );
  }

  const themeVars = generateResponsiveThemeTokens(portfolio.theme, breakpoint);
  const previewMaxWidth =
    breakpoint === 'desktop'
      ? '100%'
      : `${BREAKPOINT_CONFIG[breakpoint].previewWidthPx}px`;

  return (
    <div className="h-screen bg-[#F5EFE0] text-[#191A16] flex flex-col overflow-hidden">
      {/* Studio Top Toolbar (Tablet & Desktop Accessible NFR-06) */}
      <header className="min-h-14 border-b border-[#E7E0D0] bg-[#FFFDF7] px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            to="/dashboard"
            className="p-2 rounded-lg border border-[#E7E0D0] hover:bg-[#F5EFE0] text-[#191A16] transition-colors"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => setShowLeftDrawer((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-[#E7E0D0] text-[#191A16]"
            aria-label="Toggle blocks and pages panel"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <input
            aria-label="Portfolio title"
            value={portfolio.title}
            onChange={(e) => useEditorStore.getState().updateSeoAndTitle({ title: e.target.value })}
            className="bg-transparent border border-transparent hover:border-[#E7E0D0] focus:border-[#777B52] focus:bg-[#FFF8E8]/60 rounded-lg px-2 py-1 text-xs sm:text-sm font-semibold text-[#191A16] w-36 sm:w-48 focus:outline-none"
          />
          <span
            className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
              saveStatus === 'saving'
                ? 'bg-[#F4D76B]/30 text-[#665109]'
                : saveStatus === 'error'
                  ? 'bg-rose-100 text-rose-800 border border-rose-200'
                  : saveStatus === 'dirty'
                    ? 'bg-[#E7E0D0] text-[#3D3C34]'
                    : 'bg-[#777B52]/15 text-[#565A38]'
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
        <div className="flex items-center gap-1 bg-[#F5EFE0] border border-[#E7E0D0] rounded-lg p-1 shrink-0">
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
                className={`p-1.5 rounded-md text-xs transition-colors ${
                  breakpoint === b.id
                    ? 'bg-[#191A16] text-[#FFF8E8] shadow-xs'
                    : 'text-[#615F52] hover:text-[#191A16]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {/* Right Studio Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 text-[11px] text-[#3D3C34] font-medium">
            <Users className={`w-3.5 h-3.5 ${realtimeConnected ? 'text-[#777B52]' : 'text-[#8E8B7A]'}`} />
            <span>{Math.max(1, peers.length)}</span>
          </div>

          <button
            type="button"
            onClick={() => setSnapGridEnabled((v) => !v)}
            title="Toggle Canvas Alignment Grid"
            className={`hidden md:inline-flex items-center px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
              snapGridEnabled ? 'border-[#777B52] bg-[#777B52] text-[#FFF8E8]' : 'border-[#E7E0D0] text-[#191A16]'
            }`}
          >
            Grid
          </button>
          <div className="relative hidden md:inline-flex items-center shrink-0">
            <select
              aria-label="Canvas Zoom"
              value={canvasZoom}
              onChange={(e) => setCanvasZoom(Number(e.target.value))}
              className="appearance-none h-8 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8] pl-2.5 pr-6 text-[11px] font-semibold text-[#191A16] whitespace-nowrap cursor-pointer"
            >
              <option value={75}>75%</option>
              <option value={100}>100%</option>
              <option value={125}>125%</option>
            </select>
            <span className="pointer-events-none absolute right-2 text-[9px] text-[#615F52]">▾</span>
          </div>
          <button type="button" onClick={undo} disabled={past.length === 0} title="Undo (Ctrl+Z)" className="p-2 rounded-lg border border-[#E7E0D0] hover:bg-[#F5EFE0] disabled:opacity-40 text-[#191A16]">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={redo} disabled={future.length === 0} title="Redo (Ctrl+Y)" className="p-2 rounded-lg border border-[#E7E0D0] hover:bg-[#F5EFE0] disabled:opacity-40 text-[#191A16]">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => performSave(portfolio, false)} title="Save now" className="p-2 rounded-lg border border-[#E7E0D0] hover:bg-[#F5EFE0] text-[#191A16]">
            <Save className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={handleLoadVersions} title="Version History (Last 5)" className="p-2 rounded-lg border border-[#E7E0D0] hover:bg-[#F5EFE0] text-[#191A16]">
            <History className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setAiOpen(true)} title="Pagecraft AI Studio" className="p-2 rounded-lg border border-[#777B52]/35 bg-[#F5EFE0] text-[#565A38] hover:bg-[#F4D76B]/30">
            <Sparkles className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setGithubOpen(true)} title="Import from GitHub" className="p-2 rounded-lg border border-[#E7E0D0] hover:bg-[#F5EFE0] text-[#191A16]">
            <Github className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={async () => {
              setProfileSyncOpen(true);
              try {
                const [prev, hist] = await Promise.all([
                  apiRequest('/sync/preview', { method: 'POST', body: { direction: profileSyncDir, targetId: portfolioId || portfolio.id } }),
                  apiRequest('/sync/history'),
                ]);
                setProfileSyncPreview(prev);
                setProfileSyncEvents(hist || []);
                const defaults: Record<string, 'keep_target' | 'overwrite_with_source'> = {};
                for (const c of prev?.conflicts || []) defaults[c.fieldPath] = 'keep_target';
                setProfileSyncResolutions(defaults);
              } catch (err: any) {
                notify('error', 'Profile sync error', err?.message);
              }
            }}
            title="Sync with Professional Profile"
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#777B52]/35 bg-[#FFF8E8] hover:bg-[#F5EFE0] text-[11px] font-semibold text-[#565A38]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync Profile</span>
          </button>
          <button type="button" onClick={() => downloadClientNormalPdf(portfolio)} title="Download Normal PDF" className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D0] hover:bg-[#F5EFE0] text-[11px] font-medium text-[#191A16]">
            <FileDown className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button type="button" onClick={handleDownloadAtsPdf} title="Download Server ATS PDF (Pro/Business)" className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#777B52]/35 bg-[#FFF8E8] hover:bg-[#F5EFE0] text-[11px] font-semibold text-[#565A38]">
            <span>ATS</span>
          </button>
          <Link
            to={`/preview/${portfolioId || portfolio.id}`}
            title="Preview Portfolio Draft"
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E0D0] hover:bg-[#F5EFE0] text-[11px] font-medium text-[#191A16]"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview</span>
          </Link>

          <button
            type="button"
            onClick={handlePublishToggle}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              portfolio.isPublished
                ? 'bg-[#777B52] hover:bg-[#626642] text-[#FFF8E8]'
                : 'bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] shadow-xs'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{portfolio.isPublished ? 'Update Live' : 'Publish'}</span>
          </button>

          {portfolio.isPublished && (
            <Link
              to={`/p/${portfolio.slug}`}
              title="Open published portfolio"
              className="p-2 rounded-lg border border-[#777B52]/35 bg-[#F5EFE0] text-[#565A38] hover:text-[#191A16]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setShowRightDrawer((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-[#E7E0D0] text-[#191A16]"
            aria-label="Toggle block inspector panel"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Draft Recovery Banner */}
      {recoveryCandidate && (
        <div className="bg-[#F4D76B]/30 border-b border-[#D8C589] px-4 py-2 flex items-center justify-between text-xs text-[#191A16]">
          <span className="font-medium">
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
              className="px-3 py-1 rounded-full bg-[#191A16] text-[#FFF8E8] font-semibold"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                if (portfolioId) clearLocalDraftRecovery(portfolioId);
                setRecoveryCandidate(null);
              }}
              className="px-3 py-1 rounded-full border border-[#191A16]/25 font-medium"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {saveError && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-1.5 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-2">
          <span>Autosave warning: {saveError}</span>
          {saveConflict && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => resolveSaveConflict('reload')}
                className="px-2.5 py-1 rounded-lg bg-[#FFFDF7] border border-rose-300 text-[#191A16] font-semibold"
              >
                Reload Latest Server Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  resolveSaveConflict('overwrite');
                  if (portfolio) void performSave(portfolio, false);
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-700 text-white font-semibold"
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
          } w-64 shrink-0 flex-col border-r border-[#E7E0D0] bg-[#FFFDF7]`}
        >
          <div className="grid grid-cols-5 border-b border-[#E7E0D0] bg-[#F5EFE0]/60 p-1 gap-0.5">
            {([
              { id: 'blocks', label: 'Blocks' },
              { id: 'freeform', label: 'Canvas' },
              { id: 'components', label: 'Lib' },
              { id: 'pages', label: 'Pages' },
              { id: 'nav', label: 'Nav' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLeftTab(t.id)}
                className={`py-1.5 rounded-lg text-[10px] font-semibold transition-colors ${
                  leftTab === t.id ? 'bg-[#191A16] text-[#FFF8E8] shadow-xs' : 'text-[#615F52] hover:text-[#191A16]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {leftTab === 'blocks' &&
              EXTENDED_COMPONENT_LIST.map((def) => (
                <DraggableLibraryBlock
                  key={def.type}
                  def={def}
                  onQuickAdd={() => {
                    setSelectedFreeformId(null);
                    addBlockToActivePage(def.type);
                    setShowLeftDrawer(false);
                  }}
                />
              ))}

            {leftTab === 'freeform' && (
              <div className="space-y-2">
                <p className="text-[11px] text-[#615F52] px-1">
                  20 typed Freeform Elements (Flow / Grid / Flex / Positioned):
                </p>
                {FREEFORM_ELEMENT_REGISTRY.map((entry) => (
                  <button
                    key={entry.type}
                    type="button"
                    onClick={() => {
                      if (!activePage) return;
                      const current = Array.isArray(activePage.freeformElements) ? activePage.freeformElements : [];
                      const nextEl = createDefaultFreeformElement(
                        entry.type as FreeformElementType,
                        `ff-${Date.now().toString(36)}-${current.length}`,
                        current.length
                      );
                      updatePage(activePage.id, {
                        editorMode: 'hybrid',
                        freeformElements: [...current, nextEl],
                      });
                      setSelectedBlock(null);
                      setSelectedFreeformId(nextEl.id);
                      setShowLeftDrawer(false);
                    }}
                    className="w-full text-left p-2.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] transition-colors flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#191A16]">{entry.label}</div>
                      <div className="text-[10px] text-[#615F52]">{entry.category}</div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-[#777B52]" />
                  </button>
                ))}
              </div>
            )}

            {leftTab === 'components' && (
              <div className="space-y-3 text-xs">
                <div className="font-bold text-[10px] uppercase tracking-wider text-[#615F52]">
                  My Reusable Library ({myComponents.length})
                </div>
                {myComponents.length === 0 ? (
                  <p className="text-[11px] text-[#615F52]">
                    No saved components yet. Select any Canvas element or visit My Components to save reusable layouts.
                  </p>
                ) : (
                  myComponents.map((comp) => (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => {
                        if (!activePage) return;
                        const current = Array.isArray(activePage.freeformElements) ? activePage.freeformElements : [];
                        const cloned = cloneElementsWithFreshIds(comp.elements, 'cmp', comp.id).map((el, i) => ({
                          ...el,
                          order: current.length + i,
                        }));
                        updatePage(activePage.id, {
                          editorMode: 'hybrid',
                          freeformElements: [...current, ...cloned],
                        });
                        setSelectedBlock(null);
                        if (cloned[0]) setSelectedFreeformId(cloned[0].id);
                        notify('info', 'Inserted component copy', `${comp.name} added independently to canvas.`);
                      }}
                      className="w-full text-left p-2.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52]"
                    >
                      <div className="font-semibold text-[#191A16]">{comp.name}</div>
                      <div className="text-[10px] text-[#615F52]">{comp.category} · {comp.elements.length} el</div>
                    </button>
                  ))
                )}

                {Array.isArray((portfolio as any).localComponents) && (portfolio as any).localComponents.length > 0 && (
                  <div className="pt-2 border-t border-[#E7E0D0] space-y-1.5">
                    <div className="font-bold text-[10px] uppercase tracking-wider text-[#615F52]">
                      Portfolio Local Components
                    </div>
                    {(portfolio as any).localComponents.map((lc: CustomComponentDefinition) => (
                      <button
                        key={lc.id}
                        type="button"
                        onClick={() => {
                          if (!activePage) return;
                          const current = Array.isArray(activePage.freeformElements) ? activePage.freeformElements : [];
                          const cloned = cloneElementsWithFreshIds(lc.elements, 'lcmp', lc.id).map((el, i) => ({
                            ...el,
                            order: current.length + i,
                          }));
                          updatePage(activePage.id, { freeformElements: [...current, ...cloned] });
                        }}
                        className="w-full text-left p-2 rounded-xl border border-[#E7E0D0] bg-white hover:border-[#777B52]"
                      >
                        <div className="font-semibold text-[#191A16]">{lc.name}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {leftTab === 'pages' && (
              <div className="space-y-3">
                <div className="flex gap-1.5">
                  <input
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="New page title"
                    className="flex-1 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/70 px-2.5 py-1.5 text-xs text-[#191A16] placeholder:text-[#8E8B7A] focus:border-[#777B52] focus:outline-none"
                  />
                  <button type="button" onClick={handleAddPage} className="px-2.5 rounded-lg bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] text-xs font-semibold">
                    +
                  </button>
                </div>
                {portfolio.pages.map((p) => (
                  <div
                    key={p.id}
                    className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      activePage?.id === p.id
                        ? 'border-[#777B52] bg-[#F5EFE0] text-[#191A16]'
                        : 'border-[#E7E0D0] bg-[#FFF8E8]/60 text-[#3D3C34] hover:border-[#777B52]/50'
                    }`}
                    onClick={() => setActivePage(p.id)}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{p.title}</p>
                      <p className="text-[10px] font-mono text-[#615F52]">/{p.slug || ''}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updatePage(p.id, { isVisible: !p.isVisible });
                        }}
                        title="Toggle page visibility"
                        className="p-1 text-[#615F52] hover:text-[#191A16]"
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
                          className="p-1 text-[#615F52] hover:text-rose-700"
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
                <div className="space-y-2 p-2.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/70">
                  <input
                    value={newNavLabel}
                    onChange={(e) => setNewNavLabel(e.target.value)}
                    placeholder="Link label"
                    className="w-full rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] px-2.5 py-1.5 text-xs text-[#191A16] placeholder:text-[#8E8B7A]"
                  />
                  <select
                    value={newNavPageId || portfolio.pages[0]?.id || ''}
                    onChange={(e) => setNewNavPageId(e.target.value)}
                    className="w-full rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] px-2 py-1.5 text-xs text-[#191A16]"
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
                    className="w-full py-1.5 rounded-lg bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] text-xs font-semibold"
                  >
                    Add Navbar Link
                  </button>
                </div>

                {portfolio.navigation.links.map((lnk, idx) => (
                  <div key={`${lnk.pageId}-${idx}`} className="flex items-center justify-between p-2.5 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 text-xs text-[#191A16]">
                    <span className="font-medium">{lnk.label}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateNavigation({
                          ...portfolio.navigation,
                          links: portfolio.navigation.links.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-rose-700 hover:text-rose-800"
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
          className="flex-1 min-w-0 overflow-y-auto bg-[#EAE2CE] p-4 sm:p-6 flex justify-center"
          onClick={() => setSelectedBlock(null)}
        >
          <div
            ref={setCanvasDropRef}
            data-testid="editor-canvas-dropzone"
            className={`w-full transition-all duration-200 rounded-2xl border overflow-hidden shadow-editorial-lg h-fit min-h-[70vh] ${
              isDraggingFromLibrary && isCanvasOver
                ? 'border-[#777B52] ring-2 ring-[#F4D76B]'
                : 'border-[#D8CBB1]'
            }`}
            style={{
              maxWidth: previewMaxWidth,
              transform: canvasZoom !== 100 ? `scale(${canvasZoom / 100})` : undefined,
              transformOrigin: 'top center',
              ...(themeVars as React.CSSProperties),
              backgroundColor: 'var(--pc-color-bg, #090d16)',
              color: 'var(--pc-color-text, #f8fafc)',
              fontFamily: 'var(--pc-font-family, Inter, sans-serif)',
            }}
          >
            {activePage && sortedBlocks.length > 0 && (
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
                        selectedElementPath={selectedBlockId === block.id ? selectedElementPath : null}
                        hasClipboard={Boolean(clipboardBlock)}
                        canMoveUp={index > 0}
                        canMoveDown={index < sortedBlocks.length - 1}
                        onSelect={() => {
                          setSelectedFreeformId(null);
                          setSelectedBlock(block.id, null);
                        }}
                        onSelectElement={(elementPath) => {
                          setSelectedFreeformId(null);
                          setSelectedBlock(block.id, elementPath);
                        }}
                        onReorderChild={(listKey, fromIndex, toIndex) =>
                          reorderBlockChildList(activePage.id, block.id, listKey, fromIndex, toIndex)
                        }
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
            )}

            {activePage && Array.isArray(activePage.freeformElements) && activePage.freeformElements.length > 0 && (
              <FreeformCanvasRenderer
                elements={activePage.freeformElements}
                breakpoint={breakpoint}
                theme={portfolio.theme}
                interactive
                selectedElementId={selectedFreeformId}
                showAlignmentGrid={snapGridEnabled}
                onSelectElement={(elId) => {
                  setSelectedBlock(null);
                  setSelectedFreeformId(elId);
                }}
              />
            )}

            {activePage &&
              sortedBlocks.length === 0 &&
              (!activePage.freeformElements || activePage.freeformElements.length === 0) && (
                <div className="py-24 px-6 text-center space-y-3">
                  <p className="text-sm font-medium opacity-75">This page is empty.</p>
                  <p className="text-xs opacity-50">
                    Add blocks or typed Freeform Canvas elements from the left panel to begin designing.
                  </p>
                </div>
              )}
          </div>
        </section>

        {/* Right Inspector Panel */}
        <aside
          className={`${
            showRightDrawer ? 'absolute inset-y-0 right-0 z-30 flex shadow-2xl' : 'hidden lg:flex'
          } w-80 shrink-0 flex-col border-l border-[#E7E0D0] bg-[#FFFDF7]`}
        >
          {(() => {
            const ffList: FreeformElement[] = Array.isArray(activePage?.freeformElements)
              ? activePage!.freeformElements!
              : [];
            const selectedFf = selectedFreeformId ? ffList.find((e) => e.id === selectedFreeformId) : null;
            if (activePage && selectedFf) {
              return (
                <FreeformElementInspector
                  element={selectedFf}
                  allElements={ffList}
                  breakpoint={breakpoint}
                  onChange={(patch) => {
                    const updated = ffList.map((e) => (e.id === selectedFf.id ? { ...e, ...patch } : e));
                    updatePage(activePage.id, { freeformElements: updated });
                  }}
                  onMoveOrder={(dir) => {
                    const idx = ffList.findIndex((e) => e.id === selectedFf.id);
                    const nextIdx = idx + dir;
                    if (idx < 0 || nextIdx < 0 || nextIdx >= ffList.length) return;
                    const reordered = arrayMove(ffList, idx, nextIdx).map((e, i) => ({ ...e, order: i }));
                    updatePage(activePage.id, { freeformElements: reordered });
                  }}
                  onDuplicate={() => {
                    const copy = cloneElementsWithFreshIds([selectedFf], 'ff')[0];
                    copy.order = ffList.length;
                    updatePage(activePage.id, { freeformElements: [...ffList, copy] });
                    setSelectedFreeformId(copy.id);
                  }}
                  onDelete={() => {
                    const filtered = ffList
                      .filter((e) => e.id !== selectedFf.id && e.parentId !== selectedFf.id)
                      .map((e, i) => ({ ...e, order: i }));
                    updatePage(activePage.id, { freeformElements: filtered });
                    setSelectedFreeformId(null);
                  }}
                  onSaveLocalComponent={async (compName) => {
                    const localItem: CustomComponentDefinition = {
                      id: `lcmp-${Date.now().toString(36)}`,
                      ownerId: user?.id || 'local',
                      name: compName,
                      category: 'Local',
                      schemaVersion: 1,
                      elements: cloneElementsWithFreshIds(
                        ffList.filter((e) => e.id === selectedFf.id || e.parentId === selectedFf.id).map((d) =>
                          d.id === selectedFf.id ? { ...d, parentId: null } : d
                        ),
                        'lc'
                      ),
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                    };
                    const nextLocals = [...((portfolio as any).localComponents || []), localItem];
                    await apiRequest(`/portfolios/${portfolioId || portfolio.id}`, {
                      method: 'PATCH',
                      body: { localComponents: nextLocals },
                    });
                    notify('success', 'Saved to Portfolio Local Components');
                  }}
                />
              );
            }
            return (
              <BlockInspector
                block={selectedBlock}
                selectedElementPath={selectedElementPath}
                onSelectElement={(elementPath) => setSelectedElement(elementPath)}
                theme={portfolio.theme}
                breakpoint={breakpoint}
                portfolioId={portfolioId || portfolio.id}
                onUpdateBlock={(patch) => {
                  if (activePage && selectedBlock) {
                    updateBlock(activePage.id, selectedBlock.id, patch);
                  }
                }}
                onReorderChildList={(listPath, fromIndex, toIndex) => {
                  if (activePage && selectedBlock) {
                    reorderBlockChildList(activePage.id, selectedBlock.id, listPath, fromIndex, toIndex);
                  }
                }}
                onDuplicateChildItem={(listPath, index) => {
                  if (activePage && selectedBlock) {
                    duplicateBlockChildItem(activePage.id, selectedBlock.id, listPath, index);
                  }
                }}
                onRemoveChildItem={(listPath, index) => {
                  if (activePage && selectedBlock) {
                    removeBlockChildItem(activePage.id, selectedBlock.id, listPath, index);
                  }
                }}
                onUpdateTheme={updateTheme}
              />
            );
          })()}
        </aside>
      </div>
      <DragOverlay>
        {activeDragLabel ? (
          <div className="px-3.5 py-1.5 rounded-full bg-[#191A16] text-[#F4D76B] text-xs font-bold shadow-editorial-lg border border-[#F4D76B]/40">
            {activeDragLabel}
          </div>
        ) : null}
      </DragOverlay>
      </DndContext>

      {/* Version History Modal */}
      {versionsOpen && (
        <div className="fixed inset-0 z-50 bg-[#191A16]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-editorial-lg">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg text-[#191A16]">Version History (Last 5 Snapshots)</h2>
              <button type="button" onClick={() => setVersionsOpen(false)} className="text-xs font-medium text-[#615F52] hover:text-[#191A16]">
                Close
              </button>
            </div>
            <button
              type="button"
              onClick={handleCreateManualVersion}
              className="w-full py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] text-xs font-semibold transition-colors"
            >
              Create Checkpoint Now
            </button>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {versions.length === 0 ? (
                <p className="text-xs text-[#615F52] text-center py-6">No saved snapshots yet.</p>
              ) : (
                versions.map((v) => (
                  <div key={v._id} className="p-3 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-semibold text-[#191A16]">v{v.versionNumber} — {v.label}</p>
                      <p className="text-[10px] text-[#615F52]">{new Date(v.createdAt).toLocaleString()}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(v._id)}
                      className="px-3 py-1 rounded-full bg-[#F5EFE0] hover:bg-[#EFE7D4] text-[#565A38] border border-[#777B52]/30 font-semibold"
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

      {/* Pagecraft AI Studio Modal */}
      {aiOpen && (
        <div className="fixed inset-0 z-50 bg-[#191A16]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-editorial-lg">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg text-[#191A16] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#777B52]" /> Pagecraft AI Studio Assistant
              </h2>
              <button type="button" onClick={() => setAiOpen(false)} className="text-xs font-medium text-[#615F52] hover:text-[#191A16]">
                Close
              </button>
            </div>
            <div className="space-y-2">
              <input
                value={aiRole}
                onChange={(e) => setAiRole(e.target.value)}
                placeholder="Target Role Title"
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/70 px-3 py-2 text-xs text-[#191A16] placeholder:text-[#8E8B7A]"
              />
              <input
                value={aiSkills}
                onChange={(e) => setAiSkills(e.target.value)}
                placeholder="Comma-separated core skills"
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/70 px-3 py-2 text-xs text-[#191A16] placeholder:text-[#8E8B7A]"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" disabled={aiLoading} onClick={() => handleAiAction('bio')} className="py-2 rounded-full bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] text-xs font-semibold">
                Generate Bio
              </button>
              <button type="button" disabled={aiLoading} onClick={() => handleAiAction('seo')} className="py-2 rounded-full bg-[#F5EFE0] hover:bg-[#EFE7D4] border border-[#E7E0D0] text-[#191A16] text-xs font-semibold">
                Optimize SEO
              </button>
              <button type="button" disabled={aiLoading} onClick={() => handleAiAction('critique')} className="py-2 rounded-full bg-[#777B52] hover:bg-[#626642] text-[#FFF8E8] text-xs font-semibold">
                Critique Site
              </button>
            </div>
            {aiCritiqueResult && (
              <div className="p-3.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 text-xs space-y-2 max-h-52 overflow-y-auto">
                <p className="font-bold text-[#777B52]">Score: {aiCritiqueResult.scoreOutOf100}/100</p>
                <p className="text-[#191A16] font-semibold">Recommendations:</p>
                <ul className="list-disc pl-4 space-y-1 text-[#3D3C34]">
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
        <div className="fixed inset-0 z-50 bg-[#191A16]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-editorial-lg">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg text-[#191A16]">Import Repositories from GitHub</h2>
              <button type="button" onClick={() => setGithubOpen(false)} className="text-xs font-medium text-[#615F52] hover:text-[#191A16]">
                Close
              </button>
            </div>
            <div className="flex gap-2">
              <input
                value={githubUser}
                onChange={(e) => setGithubUser(e.target.value)}
                placeholder="GitHub username (blank uses linked OAuth account)"
                className="flex-1 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/70 px-3 py-2 text-xs text-[#191A16] placeholder:text-[#8E8B7A]"
              />
              <button type="button" disabled={githubLoading} onClick={handleFetchGitHubRepos} className="px-4 py-2 rounded-full bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] text-xs font-semibold">
                {githubLoading ? 'Loading...' : 'Fetch Repos'}
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {githubRepos.map((repo) => (
                <div key={repo.id} className="p-3 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#191A16] truncate">{repo.fullName}</p>
                    <p className="text-[11px] text-[#615F52] truncate">{repo.description || 'No description'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleImportGitHubRepo(repo)}
                    className="px-3 py-1 rounded-full bg-[#F5EFE0] hover:bg-[#EFE7D4] text-[#565A38] border border-[#777B52]/30 font-semibold shrink-0"
                  >
                    Import
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {profileSyncOpen && (
        <div className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-editorial-lg max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg text-[#191A16]">Profile ↔ Portfolio Sync</h2>
              <button type="button" onClick={() => setProfileSyncOpen(false)} className="text-xs font-medium text-[#615F52] hover:text-[#191A16]">
                Close
              </button>
            </div>
            <div className="flex gap-2">
              {(['profile_to_portfolio', 'portfolio_to_profile'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={async () => {
                    setProfileSyncDir(dir);
                    try {
                      const prev = await apiRequest('/sync/preview', {
                        method: 'POST',
                        body: { direction: dir, targetId: portfolioId || portfolio.id },
                      });
                      setProfileSyncPreview(prev);
                    } catch (err: any) {
                      notify('error', 'Preview error', err?.message);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                    profileSyncDir === dir ? 'bg-[#777B52] text-[#FFF8E8]' : 'border border-[#E7E0D0]'
                  }`}
                >
                  {dir === 'profile_to_portfolio' ? 'Profile → Portfolio' : 'Portfolio → Profile'}
                </button>
              ))}
            </div>
            {profileSyncPreview && (
              <div className="space-y-2.5 text-xs">
                <div className="font-semibold">
                  Auto-Syncable Fields: {profileSyncPreview.autoSyncableFields?.length || 0}
                </div>
                {(profileSyncPreview.conflicts || []).map((c: any) => (
                  <div key={c.fieldPath} className="rounded-xl border border-[#E7E0D0] bg-[#FAF7EE] p-3 flex items-center justify-between gap-2">
                    <span className="font-semibold">{c.label}</span>
                    <select
                      value={profileSyncResolutions[c.fieldPath] || 'keep_target'}
                      onChange={(e) => setProfileSyncResolutions({ ...profileSyncResolutions, [c.fieldPath]: e.target.value as any })}
                      className="rounded-lg border border-[#E7E0D0] bg-white px-2 py-1 text-xs"
                    >
                      <option value="keep_target">Keep Custom Target</option>
                      <option value="overwrite_with_source">Overwrite with Source</option>
                    </select>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest('/sync/apply', {
                        method: 'POST',
                        body: {
                          direction: profileSyncDir,
                          targetId: portfolioId || portfolio.id,
                          resolutions: profileSyncResolutions,
                        },
                      });
                      const freshDoc = await apiRequest<PortfolioDocument>(`/portfolios/${portfolioId || portfolio.id}`);
                      loadPortfolio(freshDoc);
                      setProfileSyncOpen(false);
                      notify('success', 'Sync applied with rollback snapshot');
                    } catch (err: any) {
                      notify('error', 'Sync apply failed', err?.message);
                    }
                  }}
                  className="px-4 py-2 rounded-full bg-[#F4D76B] text-[#191A16] font-semibold"
                >
                  Apply Sync Plan
                </button>
              </div>
            )}
            {profileSyncEvents.length > 0 && (
              <div className="pt-2 border-t border-[#E7E0D0] space-y-1.5 text-xs">
                <div className="font-semibold">Recent Sync History</div>
                {profileSyncEvents.slice(0, 3).map((ev: any) => (
                  <div key={ev.id} className="flex items-center justify-between rounded-xl border border-[#E7E0D0] px-3 py-1.5">
                    <span>{ev.direction.replace(/_/g, ' ')}</span>
                    {ev.rolledBackAt ? (
                      <span className="text-[#615F52]">Rolled back</span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/sync/history/${ev.id}/rollback`, { method: 'POST' });
                          const freshDoc = await apiRequest<PortfolioDocument>(`/portfolios/${portfolioId || portfolio.id}`);
                          loadPortfolio(freshDoc);
                          setProfileSyncOpen(false);
                          notify('success', 'Sync rolled back');
                        }}
                        className="text-[#777B52] font-semibold hover:underline"
                      >
                        Rollback
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      <VoiceAiAssistant portfolioId={portfolioId || portfolio.id} />
    </div>
  );
};
