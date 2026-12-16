import React, { useState } from 'react';
import type { BreakpointKey, FreeformElement } from '@pagecraft/types';
import { ArrowDown, ArrowUp, BookmarkPlus, Copy, Lock, Trash2, Unlock } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useToast } from './ToastProvider';

export interface FreeformElementInspectorProps {
  element: FreeformElement;
  allElements: FreeformElement[];
  breakpoint: BreakpointKey;
  onChange: (patch: Partial<FreeformElement>) => void;
  onMoveOrder: (dir: -1 | 1) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onSaveLocalComponent: (name: string) => void;
}

export const FreeformElementInspector: React.FC<FreeformElementInspectorProps> = ({
  element,
  allElements,
  breakpoint,
  onChange,
  onMoveOrder,
  onDuplicate,
  onDelete,
  onSaveLocalComponent,
}) => {
  const { notify } = useToast();
  const [compName, setCompName] = useState(element.label || 'Custom Element');
  const [compCategory, setCompCategory] = useState('Cards');
  const [savingLib, setSavingLib] = useState(false);

  const containers = allElements.filter(
    (e) => e.id !== element.id && ['container', 'grid', 'flex-layout', 'card'].includes(e.type)
  );

  const c = element.content || {};
  const setContent = (patch: Record<string, any>) =>
    onChange({ content: { ...c, ...patch } });
  const setStyles = (patch: Record<string, any>) =>
    onChange({ styles: { ...(element.styles || {}), ...patch } });

  const handleSaveToPersonalLibrary = async () => {
    if (!compName.trim()) return;
    setSavingLib(true);
    try {
      const descendants = allElements.filter(
        (e) => e.id === element.id || e.parentId === element.id
      );
      await apiRequest('/components', {
        method: 'POST',
        body: {
          name: compName.trim(),
          category: compCategory,
          elements: descendants.map((d, idx) =>
            d.id === element.id ? { ...d, parentId: null, order: idx } : d
          ),
        },
      });
      notify('success', 'Saved to My Components', 'Reusable across all your portfolios.');
    } catch (err: any) {
      notify('error', 'Failed to save component', err?.message);
    } finally {
      setSavingLib(false);
    }
  };

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full text-xs text-[#191A16]">
      <div className="flex items-center justify-between border-b border-[#E7E0D0] pb-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#777B52]">
            Freeform Element
          </span>
          <h3 className="font-semibold text-sm">{element.label || element.type}</h3>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onMoveOrder(-1)} className="p-1.5 rounded border border-[#E7E0D0]" title="Move Backward">
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => onMoveOrder(1)} className="p-1.5 rounded border border-[#E7E0D0]" title="Move Forward">
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChange({ locked: !element.locked })}
            className="p-1.5 rounded border border-[#E7E0D0]"
            title={element.locked ? 'Unlock' : 'Lock'}
          >
            {element.locked ? <Lock className="w-3.5 h-3.5 text-amber-700" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
          <button type="button" onClick={onDuplicate} className="p-1.5 rounded border border-[#E7E0D0]" title="Duplicate">
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={onDelete} className="p-1.5 rounded border border-[#E7E0D0] text-rose-700" title="Delete">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Content Controls */}
      <div className="space-y-2.5">
        <div className="font-bold text-[11px] uppercase tracking-wider text-[#615F52]">Content</div>
        {'text' in c && (
          <textarea
            rows={2}
            value={c.text || ''}
            onChange={(e) => setContent({ text: e.target.value })}
            disabled={element.locked}
            className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 p-2 text-xs"
            placeholder="Element text"
          />
        )}
        {'heading' in c && (
          <input
            value={c.heading || ''}
            onChange={(e) => setContent({ heading: e.target.value })}
            disabled={element.locked}
            className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-2.5 py-1.5 text-xs"
            placeholder="Heading"
          />
        )}
        {'body' in c && (
          <textarea
            rows={3}
            value={c.body || ''}
            onChange={(e) => setContent({ body: e.target.value })}
            disabled={element.locked}
            className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 p-2 text-xs"
            placeholder="Body content"
          />
        )}
        {'label' in c && (
          <input
            value={c.label || ''}
            onChange={(e) => setContent({ label: e.target.value })}
            disabled={element.locked}
            className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-2.5 py-1.5 text-xs"
            placeholder="Label"
          />
        )}
        {'url' in c && (
          <input
            value={c.url || ''}
            onChange={(e) => setContent({ url: e.target.value })}
            disabled={element.locked}
            className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-2.5 py-1.5 text-xs"
            placeholder="https://..."
          />
        )}
      </div>

      {/* Layout & Positioning */}
      <div className="space-y-2.5 pt-2 border-t border-[#E7E0D0]">
        <div className="font-bold text-[11px] uppercase tracking-wider text-[#615F52]">
          Layout & Hierarchy ({breakpoint})
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-medium">Mode</span>
            <select
              value={element.layoutMode}
              onChange={(e) => onChange({ layoutMode: e.target.value as any })}
              className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2 py-1"
            >
              <option value="flow">Flow (Responsive)</option>
              <option value="grid">Grid</option>
              <option value="flex">Flex</option>
              <option value="free">Positioned</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium">Parent Container</span>
            <select
              value={element.parentId || ''}
              onChange={(e) => onChange({ parentId: e.target.value || null })}
              className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2 py-1"
            >
              <option value="">Page Root</option>
              {containers.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.label || ct.type}
                </option>
              ))}
            </select>
          </label>
        </div>

        {element.layoutMode === 'free' && (
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px]">Offset X (px)</span>
              <input
                type="number"
                value={element.position?.x ?? 0}
                onChange={(e) =>
                  onChange({ position: { x: Number(e.target.value), y: element.position?.y ?? 0, ...(element.position || {}) } })
                }
                className="w-full rounded-lg border border-[#E7E0D0] px-2 py-1"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px]">Max Width (px)</span>
              <input
                type="number"
                value={element.position?.width ?? 640}
                onChange={(e) =>
                  onChange({ position: { x: element.position?.x ?? 0, y: element.position?.y ?? 0, width: Number(e.target.value), ...(element.position || {}) } })
                }
                className="w-full rounded-lg border border-[#E7E0D0] px-2 py-1"
              />
            </label>
          </div>
        )}

        {(element.layoutMode === 'grid' || element.type === 'grid') && (
          <label className="block space-y-1">
            <span className="text-[11px]">Grid Columns ({breakpoint})</span>
            <input
              type="number"
              min={1}
              max={4}
              value={element.responsive?.[breakpoint]?.columns ?? element.styles?.columns ?? 2}
              onChange={(e) =>
                onChange({
                  responsive: {
                    ...(element.responsive || {}),
                    [breakpoint]: {
                      ...(element.responsive?.[breakpoint] || {}),
                      columns: Number(e.target.value),
                    },
                  },
                })
              }
              className="w-full rounded-lg border border-[#E7E0D0] px-2 py-1"
            />
          </label>
        )}

        <label className="inline-flex items-center gap-2 pt-1">
          <input
            type="checkbox"
            checked={element.visibility?.[breakpoint] !== false}
            onChange={(e) =>
              onChange({
                visibility: { ...(element.visibility || {}), [breakpoint]: e.target.checked },
              })
            }
          />
          <span>Visible on {breakpoint}</span>
        </label>
      </div>

      {/* Styling */}
      <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
        <div className="font-bold text-[11px] uppercase tracking-wider text-[#615F52]">Styling</div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px]">Background</span>
            <input
              type="color"
              value={element.styles?.backgroundColor || '#FFFDF7'}
              onChange={(e) => setStyles({ backgroundColor: e.target.value })}
              className="w-full h-7 rounded border border-[#E7E0D0]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px]">Text Color</span>
            <input
              type="color"
              value={element.styles?.textColor || '#191A16'}
              onChange={(e) => setStyles({ textColor: e.target.value })}
              className="w-full h-7 rounded border border-[#E7E0D0]"
            />
          </label>
          <input
            value={element.styles?.padding || ''}
            onChange={(e) => setStyles({ padding: e.target.value })}
            placeholder="Padding (e.g. 16px)"
            className="rounded-lg border border-[#E7E0D0] px-2 py-1"
          />
          <input
            value={element.styles?.borderRadius || ''}
            onChange={(e) => setStyles({ borderRadius: e.target.value })}
            placeholder="Radius (e.g. 16px)"
            className="rounded-lg border border-[#E7E0D0] px-2 py-1"
          />
        </div>
      </div>

      {/* Save as Reusable Component */}
      <div className="space-y-2 pt-3 border-t border-[#E7E0D0]">
        <div className="font-bold text-[11px] uppercase tracking-wider text-[#615F52]">
          Save as Reusable Component
        </div>
        <input
          value={compName}
          onChange={(e) => setCompName(e.target.value)}
          placeholder="Component name"
          className="w-full rounded-lg border border-[#E7E0D0] px-2.5 py-1.5"
        />
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => onSaveLocalComponent(compName.trim() || 'Local Component')}
            className="flex-1 px-2.5 py-1.5 rounded-full border border-[#777B52] text-[#777B52] font-semibold text-[11px]"
          >
            Portfolio Local
          </button>
          <button
            type="button"
            disabled={savingLib}
            onClick={() => void handleSaveToPersonalLibrary()}
            className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F4D76B] text-[#191A16] font-semibold text-[11px]"
          >
            <BookmarkPlus className="w-3 h-3" /> {savingLib ? 'Saving...' : 'My Library'}
          </button>
        </div>
      </div>
    </div>
  );
};
