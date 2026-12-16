import React, { useEffect, useState } from 'react';
import type { BlockSchema, BreakpointKey, ThemeConfig } from '@pagecraft/types';
import {
  THEME_PRESETS,
  FONT_PAIRINGS,
  resolveThemeConfig,
} from '@pagecraft/theme-engine';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Box,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Palette,
  Plus,
  Sliders,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useToast } from './ToastProvider';
import { useAuthStore } from '../stores/authStore';
import {
  getBlockStructure,
  getCanonicalBlockType,
  getElementBreadcrumbs,
  INSPECTOR_INPUT_CLASS,
  INSPECTOR_LABEL_CLASS,
  type RepeatableGroupDescriptor,
  type RepeatableItemSummary,
} from './inspector/granularSchema';
import { ElementStyleControls } from './inspector/ElementStyleControls';
import { ElementContentEditor } from './inspector/ElementContentEditor';
import { ResumeIntegrationInspector } from './ResumeIntegrationInspector';

interface BlockInspectorProps {
  block: BlockSchema | null;
  selectedElementPath: string | null;
  onSelectElement: (elementPath: string | null) => void;
  theme: ThemeConfig;
  breakpoint: BreakpointKey;
  portfolioId: string;
  onUpdateBlock: (patch: Partial<BlockSchema>) => void;
  onReorderChildList: (listPath: string, fromIndex: number, toIndex: number) => void;
  onDuplicateChildItem: (listPath: string, index: number) => void;
  onRemoveChildItem: (listPath: string, index: number) => void;
  onUpdateTheme: (theme: ThemeConfig) => void;
}

const SortableRepeatableRow: React.FC<{
  item: RepeatableItemSummary;
  listPath: string;
  total: number;
  onSelect: () => void;
  onMove: (from: number, to: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}> = ({ item, listPath, total, onSelect, onMove, onDuplicate, onDelete }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `${listPath}:${item.index}`,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      data-testid={`inspector-child-row-${item.path}`}
      className={`rounded-xl border border-[#E7E0D0] bg-[#FFFDF7] p-2 flex items-center justify-between gap-1.5 ${
        isDragging ? 'opacity-60 ring-1 ring-[#777B52]' : 'hover:border-[#777B52]/70'
      }`}
    >
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag to reorder ${item.label}`}
          className="cursor-grab active:cursor-grabbing text-[#8E8B7A] hover:text-[#191A16] p-0.5 shrink-0"
        >
          <GripVertical className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onSelect}
          className="min-w-0 flex-1 text-left group"
        >
          <p className="text-xs font-semibold text-[#191A16] truncate group-hover:text-[#565A38]">
            {item.label}
          </p>
          {item.sublabel && (
            <p className="text-[10px] text-[#615F52] truncate">{item.sublabel}</p>
          )}
        </button>
      </div>
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={item.index <= 0}
          onClick={() => onMove(item.index, item.index - 1)}
          title="Move up"
          aria-label={`Move ${item.label} up`}
          className="p-1 rounded text-[#615F52] hover:text-[#191A16] disabled:opacity-30"
        >
          <ArrowUp className="w-3 h-3" />
        </button>
        <button
          type="button"
          disabled={item.index >= total - 1}
          onClick={() => onMove(item.index, item.index + 1)}
          title="Move down"
          aria-label={`Move ${item.label} down`}
          className="p-1 rounded text-[#615F52] hover:text-[#191A16] disabled:opacity-30"
        >
          <ArrowDown className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onDuplicate}
          title="Duplicate item"
          aria-label={`Duplicate ${item.label}`}
          className="p-1 rounded text-[#615F52] hover:text-[#565A38]"
        >
          <Copy className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          title="Delete item"
          aria-label={`Delete ${item.label}`}
          className="p-1 rounded text-[#615F52] hover:text-rose-700"
        >
          <Trash2 className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onSelect}
          aria-label={`Edit ${item.label}`}
          className="p-1 rounded text-[#615F52] hover:text-[#191A16]"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const BlockInspector: React.FC<BlockInspectorProps> = ({
  block,
  selectedElementPath,
  onSelectElement,
  theme,
  breakpoint,
  portfolioId,
  onUpdateBlock,
  onReorderChildList,
  onDuplicateChildItem,
  onRemoveChildItem,
  onUpdateTheme,
}) => {
  const { notify } = useToast();
  const { activeWorkspaceId } = useAuthStore();
  const [inspectorTab, setInspectorTab] = useState<'content' | 'style' | 'theme'>(
    block ? 'content' : 'theme'
  );
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const listSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Switch cleanly to Content/Structure when selecting a block or clicking a canvas element
  useEffect(() => {
    if (!block) {
      setInspectorTab('theme');
    } else if (selectedElementPath !== null) {
      setInspectorTab('content');
    } else if (inspectorTab === 'theme') {
      setInspectorTab('content');
    }
  }, [block?.id, selectedElementPath]);

  const handleCloudinaryUpload = async (
    file: File,
    onUrlReady: (secureUrl: string) => void
  ) => {
    if (!activeWorkspaceId) return;
    setUploadingMedia(true);
    try {
      const signed = await apiRequest<{
        cloudName: string;
        apiKey: string;
        timestamp: number;
        folder: string;
        signature: string;
        uploadUrl: string;
      }>('/media/sign-upload', {
        method: 'POST',
        body: { workspaceId: activeWorkspaceId, portfolioId },
      });

      const form = new FormData();
      form.append('file', file);
      form.append('api_key', signed.apiKey);
      form.append('timestamp', String(signed.timestamp));
      form.append('folder', signed.folder);
      form.append('signature', signed.signature);

      const uploadResp = await fetch(signed.uploadUrl, { method: 'POST', body: form });
      if (!uploadResp.ok) throw new Error('Cloudinary upload failed');
      const uploaded = await uploadResp.json();

      await apiRequest('/media/assets', {
        method: 'POST',
        body: {
          workspaceId: activeWorkspaceId,
          portfolioId,
          publicId: uploaded.public_id,
          secureUrl: uploaded.secure_url,
          format: uploaded.format || 'webp',
          bytes: uploaded.bytes || file.size,
          width: uploaded.width,
          height: uploaded.height,
          originalFilename: file.name,
          folder: signed.folder,
        },
      });

      onUrlReady(uploaded.secure_url);
      notify('success', 'Asset uploaded', `${file.name} saved to workspace media library.`);
    } catch (err: any) {
      notify('error', 'Upload unavailable', err?.message || 'Cloudinary upload failed');
    } finally {
      setUploadingMedia(false);
    }
  };

  const updateContent = (patch: Record<string, any>) => {
    if (!block) return;
    onUpdateBlock({ content: { ...(block as any).content, ...patch } } as any);
  };

  const handleRepeatableDragEnd = (group: RepeatableGroupDescriptor, event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const prefix = `${group.listPath}:`;
    const activeStr = String(active.id);
    const overStr = String(over.id);
    if (!activeStr.startsWith(prefix) || !overStr.startsWith(prefix)) return;
    const fromIndex = Number(activeStr.slice(prefix.length));
    const toIndex = Number(overStr.slice(prefix.length));
    if (!Number.isNaN(fromIndex) && !Number.isNaN(toIndex) && fromIndex !== toIndex) {
      onReorderChildList(group.listPath, fromIndex, toIndex);
    }
  };

  const renderSectionStructure = () => {
    if (!block) return null;
    if (block.type === 'resume-integration') {
      return (
        <ResumeIntegrationInspector
          block={block as any}
          onUpdateContent={updateContent}
        />
      );
    }
    const structure = getBlockStructure(block);
    const kind = getCanonicalBlockType(block.type);
    const c = ((block as any).content || {}) as Record<string, any>;

    return (
      <div className="space-y-4" data-testid="inspector-section-outline">
        <div className="p-2.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/80 text-[11px] text-[#3D3C34] leading-relaxed">
          Select an individual element directly on the canvas or pick one below to edit its content & style independently.
        </div>

        {/* Section-level layout selectors (only where supported by schema) */}
        {kind === 'projects' && (
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Projects Layout</label>
            <select
              className={INSPECTOR_INPUT_CLASS}
              value={c.layout || 'grid'}
              onChange={(e) => updateContent({ layout: e.target.value })}
            >
              <option value="grid">Grid</option>
              <option value="cards">Cards</option>
              <option value="compact">Compact</option>
            </select>
          </div>
        )}

        {kind === 'social-links' && (
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Links Layout</label>
            <select
              className={INSPECTOR_INPUT_CLASS}
              value={c.layout || 'pills'}
              onChange={(e) => updateContent({ layout: e.target.value })}
            >
              <option value="row">Row</option>
              <option value="grid">Grid</option>
              <option value="pills">Pills</option>
            </select>
          </div>
        )}

        {kind === 'image-gallery' && (
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Gallery Columns</label>
            <select
              className={INSPECTOR_INPUT_CLASS}
              value={c.columns || 3}
              onChange={(e) => updateContent({ columns: Number(e.target.value) })}
            >
              <option value={2}>2 Columns</option>
              <option value={3}>3 Columns</option>
              <option value={4}>4 Columns</option>
            </select>
          </div>
        )}

        {/* Clickable Static Elements Outline */}
        {structure.staticElements.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-[#3D3C34] uppercase tracking-wider">
              Elements
            </p>
            {structure.staticElements.map((el) => (
              <button
                key={el.path}
                type="button"
                data-testid={`inspector-element-link-${el.path}`}
                onClick={() => onSelectElement(el.path)}
                className="w-full text-left p-2 rounded-xl border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] hover:bg-[#F5EFE0]/60 transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{el.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{el.preview}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>
        )}

        {/* Repeatable Child Collections (Add / Drag-Reorder / Duplicate / Delete / Drill Down) */}
        {structure.repeatableGroups.map((group) => {
          const currentArr = Array.isArray(c[group.listPath]) ? c[group.listPath] : [];
          return (
            <div key={group.listPath} className="space-y-2 pt-2 border-t border-[#E7E0D0]">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-[#3D3C34] uppercase tracking-wider">
                  {group.groupLabel} ({group.items.length})
                </p>
                <button
                  type="button"
                  data-testid={`inspector-add-${group.listPath}`}
                  onClick={() => {
                    const nextArr = [...currentArr, group.createItem()];
                    updateContent({ [group.listPath]: nextArr });
                    onSelectElement(`${group.listPath}.${nextArr.length - 1}`);
                  }}
                  className="text-[11px] font-semibold text-[#565A38] hover:underline inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> {group.addButtonLabel}
                </button>
              </div>

              {group.items.length === 0 ? (
                <p className="text-[11px] text-[#8E8B7A] italic px-1">No items added yet.</p>
              ) : (
                <DndContext
                  sensors={listSensors}
                  collisionDetection={closestCenter}
                  onDragEnd={(e) => handleRepeatableDragEnd(group, e)}
                >
                  <SortableContext
                    items={group.items.map((it) => `${group.listPath}:${it.index}`)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-1.5">
                      {group.items.map((item) => (
                        <SortableRepeatableRow
                          key={item.path}
                          item={item}
                          listPath={group.listPath}
                          total={group.items.length}
                          onSelect={() => onSelectElement(item.path)}
                          onMove={(from, to) => onReorderChildList(group.listPath, from, to)}
                          onDuplicate={() => onDuplicateChildItem(group.listPath, item.index)}
                          onDelete={() => onRemoveChildItem(group.listPath, item.index)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const breadcrumbs = block ? getElementBreadcrumbs(block, selectedElementPath) : [];
  const parentBreadcrumb =
    breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : null;
  const activeCrumb = breadcrumbs[breadcrumbs.length - 1];

  return (
    <div className="h-full flex flex-col">
      {/* Header / Breadcrumb Navigation */}
      {block && (
        <div
          className="px-3.5 py-2.5 border-b border-[#E7E0D0] bg-[#FFF8E8]/80 space-y-1.5"
          data-testid="inspector-breadcrumb-bar"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#565A38] font-semibold">
              {selectedElementPath ? 'Element Inspector' : 'Section Inspector'}
            </span>
            {selectedElementPath && parentBreadcrumb && (
              <button
                type="button"
                data-testid="inspector-back-parent"
                onClick={() => onSelectElement(parentBreadcrumb.path)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#565A38] hover:text-[#191A16]"
              >
                <ArrowLeft className="w-3 h-3" />
                Back to {parentBreadcrumb.label}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.path ?? 'section'}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3 h-3 text-[#8E8B7A]" />}
                  <button
                    type="button"
                    disabled={isLast}
                    onClick={() => onSelectElement(crumb.path)}
                    className={`truncate max-w-[140px] ${
                      isLast
                        ? 'font-semibold text-[#191A16] cursor-default'
                        : 'text-[#615F52] hover:text-[#191A16] underline-offset-2 hover:underline'
                    }`}
                  >
                    {crumb.label}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
          {activeCrumb && selectedElementPath && (
            <p className="text-[10px] font-mono text-[#8E8B7A] truncate">
              {selectedElementPath}
            </p>
          )}
        </div>
      )}

      {/* Inspector Mode Tabs */}
      <div className="flex border-b border-[#E7E0D0] bg-[#FFF8E8]/70 px-2 pt-2 gap-1">
        {(
          [
            {
              id: 'content',
              label: selectedElementPath ? 'Element' : 'Structure',
              icon: Box,
              disabled: !block,
            },
            {
              id: 'style',
              label: selectedElementPath ? 'Style' : 'Design',
              icon: Sliders,
              disabled: !block,
            },
            { id: 'theme', label: 'Theme', icon: Palette, disabled: false },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              disabled={t.disabled}
              onClick={() => setInspectorTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-t-lg transition-colors ${
                inspectorTab === t.id
                  ? 'bg-[#FFFDF7] text-[#191A16] border-t border-x border-[#E7E0D0]'
                  : 'text-[#615F52] hover:text-[#191A16] disabled:opacity-40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {inspectorTab === 'content' && block && (
          selectedElementPath ? (
            <ElementContentEditor
              block={block}
              elementPath={selectedElementPath}
              uploadingMedia={uploadingMedia}
              onSelectElement={onSelectElement}
              onUpdateContent={updateContent}
              onReorderChildList={onReorderChildList}
              onDuplicateChildItem={onDuplicateChildItem}
              onRemoveChildItem={onRemoveChildItem}
              onUploadMedia={handleCloudinaryUpload}
            />
          ) : (
            renderSectionStructure()
          )
        )}

        {inspectorTab === 'style' && block && (
          selectedElementPath ? (
            <ElementStyleControls
              block={block}
              elementPath={selectedElementPath}
              onUpdateElementStyles={(elementStyles) =>
                onUpdateBlock({ elementStyles })
              }
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#191A16]">Section Visibility</span>
                <button
                  type="button"
                  onClick={() => onUpdateBlock({ hidden: !block.hidden })}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8] text-xs font-medium text-[#191A16]"
                >
                  {block.hidden ? (
                    <EyeOff className="w-3.5 h-3.5 text-rose-700" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 text-[#777B52]" />
                  )}
                  <span>{block.hidden ? 'Hidden' : 'Visible'}</span>
                </button>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
                <p className="text-[11px] font-semibold text-[#3D3C34] uppercase tracking-wider">
                  {breakpoint} Padding Overrides
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={INSPECTOR_LABEL_CLASS}>Top (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      className={INSPECTOR_INPUT_CLASS}
                      value={block.responsive?.paddingTop?.[breakpoint] ?? block.padding.top}
                      onChange={(e) =>
                        onUpdateBlock({
                          responsive: {
                            ...block.responsive,
                            paddingTop: {
                              ...block.responsive?.paddingTop,
                              [breakpoint]: Number(e.target.value),
                            },
                          },
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={INSPECTOR_LABEL_CLASS}>Bottom (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      className={INSPECTOR_INPUT_CLASS}
                      value={block.responsive?.paddingBottom?.[breakpoint] ?? block.padding.bottom}
                      onChange={(e) =>
                        onUpdateBlock({
                          responsive: {
                            ...block.responsive,
                            paddingBottom: {
                              ...block.responsive?.paddingBottom,
                              [breakpoint]: Number(e.target.value),
                            },
                          },
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
                <p className="text-[11px] font-semibold text-[#3D3C34] uppercase tracking-wider">
                  Device Visibility
                </p>
                {(['desktop', 'tablet', 'mobile'] as BreakpointKey[]).map((bp) => {
                  const isVis = block.visibility?.[bp] !== false;
                  return (
                    <label
                      key={bp}
                      className="flex items-center justify-between text-xs text-[#3D3C34] capitalize"
                    >
                      <span>Show on {bp}</span>
                      <input
                        type="checkbox"
                        checked={isVis}
                        onChange={(e) =>
                          onUpdateBlock({
                            visibility: {
                              ...block.visibility,
                              [bp]: e.target.checked,
                            },
                          })
                        }
                      />
                    </label>
                  );
                })}
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
                <p className="text-[11px] font-semibold text-[#3D3C34] uppercase tracking-wider">
                  Section Styles
                </p>
                <div>
                  <label className={INSPECTOR_LABEL_CLASS}>Text Alignment</label>
                  <select
                    className={INSPECTOR_INPUT_CLASS}
                    value={block.styles?.textAlign || 'left'}
                    onChange={(e) =>
                      onUpdateBlock({
                        styles: { ...block.styles, textAlign: e.target.value as any },
                      })
                    }
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={INSPECTOR_LABEL_CLASS}>Background</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={block.styles?.backgroundColor || '#090d16'}
                        onChange={(e) =>
                          onUpdateBlock({
                            styles: { ...block.styles, backgroundColor: e.target.value },
                          })
                        }
                        className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                      />
                      {block.styles?.backgroundColor && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBlock({
                              styles: { ...block.styles, backgroundColor: undefined },
                            })
                          }
                          className="text-[10px] text-[#615F52] hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className={INSPECTOR_LABEL_CLASS}>Corner Radius</label>
                    <select
                      className={INSPECTOR_INPUT_CLASS}
                      value={block.styles?.borderRadius || 'md'}
                      onChange={(e) =>
                        onUpdateBlock({
                          styles: { ...block.styles, borderRadius: e.target.value as any },
                        })
                      }
                    >
                      <option value="none">None</option>
                      <option value="sm">Small</option>
                      <option value="md">Medium</option>
                      <option value="lg">Large</option>
                      <option value="full">Pill</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )
        )}

        {inspectorTab === 'theme' && (
          <div className="space-y-4">
            <div>
              <label className={INSPECTOR_LABEL_CLASS}>Theme Presets (Content Preserved)</label>
              <div className="space-y-1.5">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onUpdateTheme(resolveThemeConfig(theme, { presetId: preset.id }))}
                    className="w-full text-left p-2.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/70 hover:border-[#777B52] hover:bg-[#F5EFE0] transition-colors flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#191A16]">{preset.name}</p>
                      <p className="text-[10px] text-[#615F52]">{preset.description}</p>
                    </div>
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-[#191A16]/15"
                      style={{ backgroundColor: preset.theme.colorPalette.primary }}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#E7E0D0] space-y-2">
              <label className={INSPECTOR_LABEL_CLASS}>Font Pairing</label>
              <select
                className={INSPECTOR_INPUT_CLASS}
                value={theme.fontFamily}
                onChange={(e) => onUpdateTheme(resolveThemeConfig(theme, { fontFamily: e.target.value }))}
              >
                {FONT_PAIRINGS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-[#E7E0D0] space-y-2">
              <label className={INSPECTOR_LABEL_CLASS}>Palette Tokens</label>
              {(['primary', 'background', 'surface', 'text'] as const).map((tokenKey) => (
                <div key={tokenKey} className="flex items-center justify-between gap-2 text-xs">
                  <span className="capitalize text-[#3D3C34]">{tokenKey}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={theme.colorPalette[tokenKey]}
                      onChange={(e) =>
                        onUpdateTheme(
                          resolveThemeConfig(theme, {
                            colorPalette: { [tokenKey]: e.target.value },
                          })
                        )
                      }
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                    />
                    <span className="font-mono text-[11px] text-[#615F52]">
                      {theme.colorPalette[tokenKey]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
