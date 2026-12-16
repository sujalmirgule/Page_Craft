import React from 'react';
import type { BlockSchema, ElementStyleOverride } from '@pagecraft/types';
import { patchElementStyle } from '@pagecraft/document-engine';
import { Eye, EyeOff, RotateCcw } from 'lucide-react';
import { INSPECTOR_INPUT_CLASS, INSPECTOR_LABEL_CLASS } from './granularSchema';

interface ElementStyleControlsProps {
  block: BlockSchema;
  elementPath: string;
  onUpdateElementStyles: (nextMap: Record<string, ElementStyleOverride> | undefined) => void;
}

const QUICK_PALETTE_SWATCHES = ['#191A16', '#3D3C34', '#777B52', '#F4D76B', '#F8FAFC', '#0EA5E9'];

export const ElementStyleControls: React.FC<ElementStyleControlsProps> = ({
  block,
  elementPath,
  onUpdateElementStyles,
}) => {
  const current = block.elementStyles?.[elementPath] || {};

  const applyPatch = (patch: Partial<ElementStyleOverride> | null) => {
    const next = patchElementStyle(block.elementStyles, elementPath, patch);
    onUpdateElementStyles(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between p-2.5 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60">
        <div>
          <p className="text-xs font-semibold text-[#191A16]">Element Visibility</p>
          <p className="text-[10px] text-[#615F52]">
            Hide just this element without removing its content
          </p>
        </div>
        <button
          type="button"
          data-testid="element-visibility-toggle"
          onClick={() => applyPatch({ hidden: !current.hidden })}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] text-xs font-medium text-[#191A16]"
        >
          {current.hidden ? (
            <EyeOff className="w-3.5 h-3.5 text-rose-700" />
          ) : (
            <Eye className="w-3.5 h-3.5 text-[#777B52]" />
          )}
          <span>{current.hidden ? 'Hidden' : 'Visible'}</span>
        </button>
      </div>

      <div className="space-y-2 pt-2 border-t border-[#E7E0D0]">
        <label className={INSPECTOR_LABEL_CLASS}>Text Color</label>
        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_PALETTE_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => applyPatch({ color: hex })}
              aria-label={`Set element color ${hex}`}
              className={`w-6 h-6 rounded-full border ${
                current.color?.toUpperCase() === hex.toUpperCase()
                  ? 'ring-2 ring-[#777B52] ring-offset-1 border-[#191A16]'
                  : 'border-[#E7E0D0]'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
          <input
            type="color"
            aria-label="Custom element color"
            value={current.color || '#191A16'}
            onChange={(e) => applyPatch({ color: e.target.value })}
            className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
          />
          {current.color && (
            <button
              type="button"
              onClick={() => applyPatch({ color: undefined })}
              className="text-[10px] px-2 py-0.5 rounded border border-[#E7E0D0] text-[#615F52] hover:text-[#191A16]"
            >
              Auto
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E7E0D0]">
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Font Size</label>
          <select
            aria-label="Element font size"
            className={INSPECTOR_INPUT_CLASS}
            value={current.fontSize || ''}
            onChange={(e) =>
              applyPatch({
                fontSize: (e.target.value || undefined) as ElementStyleOverride['fontSize'],
              })
            }
          >
            <option value="">Theme Default</option>
            <option value="xs">XS (12px)</option>
            <option value="sm">SM (14px)</option>
            <option value="base">Base (16px)</option>
            <option value="lg">LG (18px)</option>
            <option value="xl">XL (20px)</option>
            <option value="2xl">2XL (24px)</option>
            <option value="3xl">3XL (30px)</option>
            <option value="4xl">4XL (36px)</option>
          </select>
        </div>

        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Font Weight</label>
          <select
            aria-label="Element font weight"
            className={INSPECTOR_INPUT_CLASS}
            value={current.fontWeight || ''}
            onChange={(e) =>
              applyPatch({
                fontWeight: (e.target.value || undefined) as ElementStyleOverride['fontWeight'],
              })
            }
          >
            <option value="">Theme Default</option>
            <option value="normal">Regular (400)</option>
            <option value="medium">Medium (500)</option>
            <option value="semibold">Semibold (600)</option>
            <option value="bold">Bold (700)</option>
          </select>
        </div>
      </div>

      <div>
        <label className={INSPECTOR_LABEL_CLASS}>Alignment</label>
        <div className="grid grid-cols-4 gap-1">
          {(['', 'left', 'center', 'right'] as const).map((align) => (
            <button
              key={align || 'auto'}
              type="button"
              onClick={() =>
                applyPatch({
                  textAlign: (align || undefined) as ElementStyleOverride['textAlign'],
                })
              }
              className={`py-1 rounded-lg border text-[11px] font-medium capitalize ${
                (current.textAlign || '') === align
                  ? 'border-[#777B52] bg-[#F5EFE0] text-[#191A16]'
                  : 'border-[#E7E0D0] bg-[#FFF8E8]/50 text-[#615F52]'
              }`}
            >
              {align || 'Auto'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E7E0D0]">
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Margin Top (px)</label>
          <input
            type="number"
            min={0}
            max={120}
            className={INSPECTOR_INPUT_CLASS}
            value={current.marginTop ?? ''}
            placeholder="0"
            onChange={(e) =>
              applyPatch({
                marginTop:
                  e.target.value === ''
                    ? undefined
                    : Math.max(0, Math.min(120, Number(e.target.value))),
              })
            }
          />
        </div>
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Margin Bottom (px)</label>
          <input
            type="number"
            min={0}
            max={120}
            className={INSPECTOR_INPUT_CLASS}
            value={current.marginBottom ?? ''}
            placeholder="0"
            onChange={(e) =>
              applyPatch({
                marginBottom:
                  e.target.value === ''
                    ? undefined
                    : Math.max(0, Math.min(120, Number(e.target.value))),
              })
            }
          />
        </div>
      </div>

      {Object.keys(current).length > 0 && (
        <button
          type="button"
          onClick={() => applyPatch(null)}
          className="w-full py-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8] hover:bg-[#F5EFE0] text-xs font-medium text-[#615F52] inline-flex items-center justify-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Element Styles
        </button>
      )}
    </div>
  );
};
