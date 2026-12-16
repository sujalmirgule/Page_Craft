import React from 'react';
import type { BlockSchema } from '@pagecraft/types';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  getCanonicalBlockType,
  INSPECTOR_INPUT_CLASS,
  INSPECTOR_LABEL_CLASS,
  validateEmailValue,
  validateOptionalUrl,
} from './granularSchema';

interface ElementContentEditorProps {
  block: BlockSchema;
  elementPath: string;
  uploadingMedia: boolean;
  onSelectElement: (elementPath: string | null) => void;
  onUpdateContent: (patch: Record<string, any>) => void;
  onReorderChildList: (listPath: string, fromIndex: number, toIndex: number) => void;
  onDuplicateChildItem: (listPath: string, index: number) => void;
  onRemoveChildItem: (listPath: string, index: number) => void;
  onUploadMedia: (file: File, onUrlReady: (url: string) => void) => void;
}

const FieldHint: React.FC<{ error?: string | null; help?: string }> = ({ error, help }) => {
  if (error) {
    return <p className="mt-1 text-[10px] font-medium text-rose-700">{error}</p>;
  }
  if (help) {
    return <p className="mt-1 text-[10px] text-[#8E8B7A]">{help}</p>;
  }
  return null;
};

const ChildItemActions: React.FC<{
  listPath: string;
  index: number;
  total: number;
  label: string;
  onReorderChildList: (listPath: string, from: number, to: number) => void;
  onDuplicateChildItem: (listPath: string, index: number) => void;
  onRemoveChildItem: (listPath: string, index: number) => void;
}> = ({
  listPath,
  index,
  total,
  label,
  onReorderChildList,
  onDuplicateChildItem,
  onRemoveChildItem,
}) => (
  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#E7E0D0]">
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={index <= 0}
        onClick={() => onReorderChildList(listPath, index, index - 1)}
        title={`Move ${label} up`}
        className="p-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] text-[#3D3C34] hover:border-[#777B52] disabled:opacity-35"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        disabled={index >= total - 1}
        onClick={() => onReorderChildList(listPath, index, index + 1)}
        title={`Move ${label} down`}
        className="p-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] text-[#3D3C34] hover:border-[#777B52] disabled:opacity-35"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onDuplicateChildItem(listPath, index)}
        title={`Duplicate ${label}`}
        className="px-2 py-1 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] text-[11px] font-medium text-[#3D3C34] hover:border-[#777B52] inline-flex items-center gap-1"
      >
        <Copy className="w-3 h-3" />
        Duplicate
      </button>
    </div>
    <button
      type="button"
      onClick={() => onRemoveChildItem(listPath, index)}
      title={`Delete ${label}`}
      className="px-2 py-1 rounded-lg border border-rose-200 bg-rose-50/70 text-[11px] font-medium text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1"
    >
      <Trash2 className="w-3 h-3" />
      Delete
    </button>
  </div>
);

export const ElementContentEditor: React.FC<ElementContentEditorProps> = ({
  block,
  elementPath,
  uploadingMedia,
  onSelectElement,
  onUpdateContent,
  onReorderChildList,
  onDuplicateChildItem,
  onRemoveChildItem,
  onUploadMedia,
}) => {
  const kind = getCanonicalBlockType(block.type);
  const c = ((block as any).content || {}) as Record<string, any>;
  const parts = elementPath.split('.');

  const updateArrayItem = (listKey: string, idx: number, patch: any) => {
    const arr = Array.isArray(c[listKey]) ? [...c[listKey]] : [];
    const current = arr[idx];
    arr[idx] =
      current && typeof current === 'object' && patch && typeof patch === 'object'
        ? { ...current, ...patch }
        : patch;
    onUpdateContent({ [listKey]: arr });
  };

  const renderUploadButton = (label: string, onUrl: (url: string) => void) => (
    <label className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8] hover:border-[#777B52] text-[11px] font-medium text-[#3D3C34] cursor-pointer">
      <Upload className="w-3 h-3" />
      <span>{uploadingMedia ? 'Uploading...' : label}</span>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUploadMedia(f, onUrl);
        }}
      />
    </label>
  );

  // Common Section Heading for non-hero blocks
  if (elementPath === 'title' && kind !== 'hero') {
    return (
      <div className="space-y-3" data-testid="element-editor-title">
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Section Heading</label>
          <input
            aria-label="Section Heading"
            className={INSPECTOR_INPUT_CLASS}
            value={c.title || ''}
            placeholder="Section title"
            onChange={(e) => onUpdateContent({ title: e.target.value })}
          />
          <FieldHint
            error={kind !== 'rich-text' && !String(c.title || '').trim() ? 'Heading cannot be empty.' : null}
          />
        </div>
      </div>
    );
  }

  // 1. HERO / HEADER
  if (kind === 'hero') {
    if (elementPath === 'fullName') {
      return (
        <div className="space-y-3" data-testid="element-editor-hero-fullName">
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Name</label>
            <input
              aria-label="Name"
              className={INSPECTOR_INPUT_CLASS}
              value={c.fullName || ''}
              onChange={(e) => onUpdateContent({ fullName: e.target.value })}
            />
            <FieldHint
              error={!String(c.fullName || '').trim() ? 'Name is required.' : null}
              help="Primary hero display name."
            />
          </div>
        </div>
      );
    }

    if (elementPath === 'headline') {
      return (
        <div className="space-y-3" data-testid="element-editor-hero-headline">
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Professional Role / Headline</label>
            <input
              aria-label="Professional Role"
              className={INSPECTOR_INPUT_CLASS}
              value={c.headline || ''}
              placeholder="e.g. Staff Product Designer & Frontend Architect"
              onChange={(e) => onUpdateContent({ headline: e.target.value })}
            />
          </div>
        </div>
      );
    }

    if (elementPath === 'bioShort') {
      return (
        <div className="space-y-3" data-testid="element-editor-hero-bioShort">
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Short Description / Introduction</label>
            <textarea
              rows={4}
              aria-label="Short Description"
              className={INSPECTOR_INPUT_CLASS}
              value={c.bioShort || ''}
              placeholder="Concise introduction shown under your role"
              onChange={(e) => onUpdateContent({ bioShort: e.target.value })}
            />
          </div>
        </div>
      );
    }

    if (elementPath === 'avatarUrl') {
      return (
        <div className="space-y-3" data-testid="element-editor-hero-avatarUrl">
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Avatar Image URL</label>
            <input
              aria-label="Avatar URL"
              className={INSPECTOR_INPUT_CLASS}
              value={c.avatarUrl || ''}
              placeholder="https://..."
              onChange={(e) => onUpdateContent({ avatarUrl: e.target.value })}
            />
            <FieldHint error={validateOptionalUrl(c.avatarUrl)} />
            {renderUploadButton('Upload Avatar Photo', (url) =>
              onUpdateContent({ avatarUrl: url })
            )}
          </div>
        </div>
      );
    }

    if (elementPath === 'ctaButton') {
      const hasCta = Boolean(c.ctaButton);
      return (
        <div className="space-y-3" data-testid="element-editor-hero-ctaButton">
          {!hasCta ? (
            <button
              type="button"
              onClick={() =>
                onUpdateContent({ ctaButton: { label: 'Get in Touch', url: 'https://example.com' } })
              }
              className="w-full py-2 rounded-lg bg-[#F4D76B] hover:bg-[#e8ca5c] text-[#191A16] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Enable CTA Button
            </button>
          ) : (
            <>
              <div>
                <label className={INSPECTOR_LABEL_CLASS}>Button Label</label>
                <input
                  aria-label="CTA Button Label"
                  className={INSPECTOR_INPUT_CLASS}
                  value={c.ctaButton.label || ''}
                  onChange={(e) =>
                    onUpdateContent({ ctaButton: { ...c.ctaButton, label: e.target.value } })
                  }
                />
                <FieldHint
                  error={!String(c.ctaButton.label || '').trim() ? 'Button label is required.' : null}
                />
              </div>
              <div>
                <label className={INSPECTOR_LABEL_CLASS}>Destination URL</label>
                <input
                  aria-label="CTA Button URL"
                  className={INSPECTOR_INPUT_CLASS}
                  value={c.ctaButton.url || ''}
                  onChange={(e) =>
                    onUpdateContent({ ctaButton: { ...c.ctaButton, url: e.target.value } })
                  }
                />
                <FieldHint error={validateOptionalUrl(c.ctaButton.url)} />
              </div>
              <button
                type="button"
                onClick={() => onUpdateContent({ ctaButton: undefined })}
                className="w-full py-1.5 rounded-lg border border-rose-200 bg-rose-50/70 text-xs font-medium text-rose-700 hover:bg-rose-100"
              >
                Remove CTA Button
              </button>
            </>
          )}
        </div>
      );
    }

    if (parts[0] === 'socialLinks' && parts.length === 2) {
      const idx = Number(parts[1]);
      const links = Array.isArray(c.socialLinks) ? c.socialLinks : [];
      const item = links[idx];
      if (!item) return null;
      return (
        <div className="space-y-3" data-testid={`element-editor-hero-socialLinks-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Platform / Label</label>
            <input
              aria-label="Link Platform"
              className={INSPECTOR_INPUT_CLASS}
              value={item.platform || ''}
              placeholder="GitHub / LinkedIn"
              onChange={(e) => updateArrayItem('socialLinks', idx, { platform: e.target.value })}
            />
          </div>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Profile URL</label>
            <input
              aria-label="Link URL"
              className={INSPECTOR_INPUT_CLASS}
              value={item.url || ''}
              placeholder="https://github.com/..."
              onChange={(e) => updateArrayItem('socialLinks', idx, { url: e.target.value })}
            />
            <FieldHint error={validateOptionalUrl(item.url)} />
          </div>
          <ChildItemActions
            listPath="socialLinks"
            index={idx}
            total={links.length}
            label={`${item.platform || 'Social'} Link`}
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }
  }

  // 2. ABOUT
  if (kind === 'about') {
    if (parts[0] === 'bioParagraphs' && parts.length === 2) {
      const idx = Number(parts[1]);
      const list = Array.isArray(c.bioParagraphs) ? c.bioParagraphs : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-about-paragraph-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Paragraph {idx + 1}</label>
            <textarea
              rows={5}
              aria-label={`Paragraph ${idx + 1}`}
              className={INSPECTOR_INPUT_CLASS}
              value={list[idx] ?? ''}
              onChange={(e) => updateArrayItem('bioParagraphs', idx, e.target.value)}
            />
          </div>
          <ChildItemActions
            listPath="bioParagraphs"
            index={idx}
            total={list.length}
            label="Paragraph"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }
    if (parts[0] === 'highlights' && parts.length === 2) {
      const idx = Number(parts[1]);
      const list = Array.isArray(c.highlights) ? c.highlights : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-about-highlight-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Supporting Highlight #{idx + 1}</label>
            <input
              aria-label={`Highlight ${idx + 1}`}
              className={INSPECTOR_INPUT_CLASS}
              value={list[idx] ?? ''}
              onChange={(e) => updateArrayItem('highlights', idx, e.target.value)}
            />
          </div>
          <ChildItemActions
            listPath="highlights"
            index={idx}
            total={list.length}
            label="Highlight"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }
  }

  // 3. PROJECTS
  if (kind === 'projects' && parts[0] === 'projectsList') {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.projectsList) ? c.projectsList : [];
    const proj = list[idx];
    if (!proj) return null;

    if (parts.length === 2) {
      const subLinks = [
        { path: `projectsList.${idx}.title`, label: 'Project Title', val: proj.title },
        { path: `projectsList.${idx}.description`, label: 'Project Description', val: proj.description },
        { path: `projectsList.${idx}.imageUrl`, label: 'Project Image', val: proj.imageUrl || 'Not set' },
        { path: `projectsList.${idx}.tags`, label: 'Technologies', val: (proj.tags || []).join(', ') },
        { path: `projectsList.${idx}.demoUrl`, label: 'Live Project URL', val: proj.demoUrl || 'Not set' },
        { path: `projectsList.${idx}.repoUrl`, label: 'Source Code URL', val: proj.repoUrl || 'Not set' },
      ];
      return (
        <div className="space-y-3" data-testid={`element-editor-project-${idx}`}>
          <p className="text-[11px] text-[#615F52]">
            Select any field inside <strong>{proj.title || `Project #${idx + 1}`}</strong> to edit it individually:
          </p>
          <div className="space-y-1.5">
            {subLinks.map((sub) => (
              <button
                key={sub.path}
                type="button"
                onClick={() => onSelectElement(sub.path)}
                className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{sub.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{sub.val}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>
          <ChildItemActions
            listPath="projectsList"
            index={idx}
            total={list.length}
            label="Project"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    const field = parts[2];
    if (field === 'title') {
      return (
        <div className="space-y-2" data-testid={`element-editor-project-title-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Project Title</label>
          <input
            aria-label="Project Title"
            className={INSPECTOR_INPUT_CLASS}
            value={proj.title || ''}
            onChange={(e) => updateArrayItem('projectsList', idx, { title: e.target.value })}
          />
          <FieldHint error={!String(proj.title || '').trim() ? 'Project title is required.' : null} />
        </div>
      );
    }
    if (field === 'description') {
      return (
        <div className="space-y-2" data-testid={`element-editor-project-description-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Project Description</label>
          <textarea
            rows={5}
            aria-label="Project Description"
            className={INSPECTOR_INPUT_CLASS}
            value={proj.description || ''}
            onChange={(e) => updateArrayItem('projectsList', idx, { description: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'imageUrl') {
      return (
        <div className="space-y-2" data-testid={`element-editor-project-imageUrl-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Project Image URL</label>
          <input
            aria-label="Project Image URL"
            className={INSPECTOR_INPUT_CLASS}
            value={proj.imageUrl || ''}
            placeholder="https://..."
            onChange={(e) => updateArrayItem('projectsList', idx, { imageUrl: e.target.value })}
          />
          <FieldHint error={validateOptionalUrl(proj.imageUrl)} />
          {renderUploadButton('Upload Cover Image', (url) =>
            updateArrayItem('projectsList', idx, { imageUrl: url })
          )}
        </div>
      );
    }
    if (field === 'tags') {
      return (
        <div className="space-y-2" data-testid={`element-editor-project-tags-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Technologies (comma-separated)</label>
          <input
            aria-label="Project Technologies"
            className={INSPECTOR_INPUT_CLASS}
            value={Array.isArray(proj.tags) ? proj.tags.join(', ') : ''}
            placeholder="React, TypeScript, MongoDB"
            onChange={(e) =>
              updateArrayItem('projectsList', idx, {
                tags: e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
        </div>
      );
    }
    if (field === 'demoUrl') {
      return (
        <div className="space-y-2" data-testid={`element-editor-project-demoUrl-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Live Project URL</label>
          <input
            aria-label="Live Project URL"
            className={INSPECTOR_INPUT_CLASS}
            value={proj.demoUrl || ''}
            placeholder="https://..."
            onChange={(e) => updateArrayItem('projectsList', idx, { demoUrl: e.target.value })}
          />
          <FieldHint error={validateOptionalUrl(proj.demoUrl)} />
        </div>
      );
    }
    if (field === 'repoUrl') {
      return (
        <div className="space-y-2" data-testid={`element-editor-project-repoUrl-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Source Code URL</label>
          <input
            aria-label="Source Code URL"
            className={INSPECTOR_INPUT_CLASS}
            value={proj.repoUrl || ''}
            placeholder="https://github.com/..."
            onChange={(e) => updateArrayItem('projectsList', idx, { repoUrl: e.target.value })}
          />
          <FieldHint error={validateOptionalUrl(proj.repoUrl)} />
        </div>
      );
    }
  }

  // 4. SKILLS
  if (kind === 'skills' && parts[0] === 'categories') {
    const idx = Number(parts[1]);
    const categories = Array.isArray(c.categories) ? c.categories : [];
    const cat = categories[idx];
    if (!cat) return null;

    if (parts.length === 2) {
      const skillsList = Array.isArray(cat.skillsList) ? cat.skillsList : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-skills-category-${idx}`}>
          <button
            type="button"
            onClick={() => onSelectElement(`categories.${idx}.categoryName`)}
            className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-semibold text-[#191A16]">Category Name</p>
              <p className="text-[10px] text-[#615F52]">{cat.categoryName}</p>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A]" />
          </button>

          <div className="space-y-1.5 pt-2 border-t border-[#E7E0D0]">
            <div className="flex items-center justify-between">
              <span className={INSPECTOR_LABEL_CLASS}>Individual Skills ({skillsList.length})</span>
              <button
                type="button"
                onClick={() => {
                  const next = [...skillsList, 'New Skill'];
                  updateArrayItem('categories', idx, { skillsList: next });
                  onSelectElement(`categories.${idx}.skillsList.${next.length - 1}`);
                }}
                className="text-[11px] font-semibold text-[#565A38] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add Skill
              </button>
            </div>
            {skillsList.map((skill: string, sIdx: number) => (
              <div
                key={sIdx}
                className="flex items-center justify-between p-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7]"
              >
                <button
                  type="button"
                  onClick={() => onSelectElement(`categories.${idx}.skillsList.${sIdx}`)}
                  className="text-left text-xs font-medium text-[#191A16] hover:text-[#565A38] flex-1 truncate"
                >
                  {skill}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={sIdx === 0}
                    onClick={() => onReorderChildList(`categories.${idx}.skillsList`, sIdx, sIdx - 1)}
                    className="p-1 text-[#615F52] disabled:opacity-30"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={sIdx === skillsList.length - 1}
                    onClick={() => onReorderChildList(`categories.${idx}.skillsList`, sIdx, sIdx + 1)}
                    className="p-1 text-[#615F52] disabled:opacity-30"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={skillsList.length <= 1}
                    onClick={() => onRemoveChildItem(`categories.${idx}.skillsList`, sIdx)}
                    className="p-1 text-rose-700 disabled:opacity-30"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <ChildItemActions
            listPath="categories"
            index={idx}
            total={categories.length}
            label="Category"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    if (parts.length === 3 && parts[2] === 'categoryName') {
      return (
        <div className="space-y-2" data-testid={`element-editor-skills-categoryName-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Skill Category Name</label>
          <input
            aria-label="Skill Category Name"
            className={INSPECTOR_INPUT_CLASS}
            value={cat.categoryName || ''}
            onChange={(e) => updateArrayItem('categories', idx, { categoryName: e.target.value })}
          />
          <FieldHint
            error={!String(cat.categoryName || '').trim() ? 'Category name is required.' : null}
          />
        </div>
      );
    }

    if (parts.length === 4 && parts[2] === 'skillsList') {
      const sIdx = Number(parts[3]);
      const skillsList = Array.isArray(cat.skillsList) ? cat.skillsList : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-skills-item-${idx}-${sIdx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Skill Name</label>
            <input
              aria-label="Skill Name"
              className={INSPECTOR_INPUT_CLASS}
              value={skillsList[sIdx] ?? ''}
              onChange={(e) => {
                const next = [...skillsList];
                next[sIdx] = e.target.value;
                updateArrayItem('categories', idx, { skillsList: next });
              }}
            />
          </div>
          <ChildItemActions
            listPath={`categories.${idx}.skillsList`}
            index={sIdx}
            total={skillsList.length}
            label="Skill"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }
  }

  // 5. EXPERIENCE
  if (kind === 'experience' && parts[0] === 'timeline') {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.timeline) ? c.timeline : [];
    const item = list[idx];
    if (!item) return null;

    if (parts.length === 2) {
      const achs = Array.isArray(item.achievements) ? item.achievements : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-experience-${idx}`}>
          <div className="space-y-1.5">
            {[
              { path: `timeline.${idx}.role`, label: 'Job Title', val: item.role },
              { path: `timeline.${idx}.company`, label: 'Company & Location', val: item.company },
              {
                path: `timeline.${idx}.period`,
                label: 'Employment Period',
                val: `${item.startDate} — ${item.isCurrent ? 'Present' : item.endDate}`,
              },
            ].map((sub) => (
              <button
                key={sub.path}
                type="button"
                onClick={() => onSelectElement(sub.path)}
                className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{sub.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{sub.val}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#E7E0D0]">
            <div className="flex items-center justify-between">
              <span className={INSPECTOR_LABEL_CLASS}>Responsibilities ({achs.length})</span>
              <button
                type="button"
                onClick={() => {
                  const next = [...achs, 'Delivered key engineering outcome.'];
                  updateArrayItem('timeline', idx, { achievements: next });
                  onSelectElement(`timeline.${idx}.achievements.${next.length - 1}`);
                }}
                className="text-[11px] font-semibold text-[#565A38] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add Bullet
              </button>
            </div>
            {achs.map((ach: string, aIdx: number) => (
              <button
                key={aIdx}
                type="button"
                onClick={() => onSelectElement(`timeline.${idx}.achievements.${aIdx}`)}
                className="w-full text-left p-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-[11px] text-[#3D3C34] truncate"
              >
                • {ach}
              </button>
            ))}
          </div>

          <ChildItemActions
            listPath="timeline"
            index={idx}
            total={list.length}
            label="Experience Entry"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    if (parts.length === 3 && parts[2] === 'role') {
      return (
        <div className="space-y-2" data-testid={`element-editor-experience-role-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Job Title</label>
          <input
            aria-label="Job Title"
            className={INSPECTOR_INPUT_CLASS}
            value={item.role || ''}
            onChange={(e) => updateArrayItem('timeline', idx, { role: e.target.value })}
          />
        </div>
      );
    }
    if (parts.length === 3 && parts[2] === 'company') {
      return (
        <div className="space-y-3" data-testid={`element-editor-experience-company-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Company Name</label>
            <input
              aria-label="Company Name"
              className={INSPECTOR_INPUT_CLASS}
              value={item.company || ''}
              onChange={(e) => updateArrayItem('timeline', idx, { company: e.target.value })}
            />
          </div>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Location (Optional)</label>
            <input
              aria-label="Company Location"
              className={INSPECTOR_INPUT_CLASS}
              value={item.location || ''}
              onChange={(e) => updateArrayItem('timeline', idx, { location: e.target.value })}
            />
          </div>
        </div>
      );
    }
    if (parts.length === 3 && parts[2] === 'period') {
      return (
        <div className="space-y-3" data-testid={`element-editor-experience-period-${idx}`}>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={INSPECTOR_LABEL_CLASS}>Start Date</label>
              <input
                aria-label="Start Date"
                className={INSPECTOR_INPUT_CLASS}
                value={item.startDate || ''}
                onChange={(e) => updateArrayItem('timeline', idx, { startDate: e.target.value })}
              />
            </div>
            <div>
              <label className={INSPECTOR_LABEL_CLASS}>End Date</label>
              <input
                aria-label="End Date"
                disabled={Boolean(item.isCurrent)}
                className={INSPECTOR_INPUT_CLASS}
                value={item.endDate || ''}
                onChange={(e) => updateArrayItem('timeline', idx, { endDate: e.target.value })}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#191A16]">
            <input
              type="checkbox"
              checked={Boolean(item.isCurrent)}
              onChange={(e) => updateArrayItem('timeline', idx, { isCurrent: e.target.checked })}
            />
            Currently working in this role
          </label>
        </div>
      );
    }
    if (parts.length === 4 && parts[2] === 'achievements') {
      const aIdx = Number(parts[3]);
      const achs = Array.isArray(item.achievements) ? item.achievements : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-experience-achievement-${idx}-${aIdx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Responsibility #{aIdx + 1}</label>
            <textarea
              rows={4}
              aria-label={`Responsibility ${aIdx + 1}`}
              className={INSPECTOR_INPUT_CLASS}
              value={achs[aIdx] ?? ''}
              onChange={(e) => {
                const next = [...achs];
                next[aIdx] = e.target.value;
                updateArrayItem('timeline', idx, { achievements: next });
              }}
            />
          </div>
          <ChildItemActions
            listPath={`timeline.${idx}.achievements`}
            index={aIdx}
            total={achs.length}
            label="Responsibility"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }
  }

  // 6. CONTACT
  if (kind === 'contact') {
    if (elementPath === 'email') {
      return (
        <div className="space-y-2" data-testid="element-editor-contact-email">
          <label className={INSPECTOR_LABEL_CLASS}>Email Address</label>
          <input
            aria-label="Contact Email"
            className={INSPECTOR_INPUT_CLASS}
            value={c.email || ''}
            onChange={(e) => onUpdateContent({ email: e.target.value })}
          />
          <FieldHint error={validateEmailValue(c.email)} />
        </div>
      );
    }
    if (elementPath === 'phone') {
      return (
        <div className="space-y-2" data-testid="element-editor-contact-phone">
          <label className={INSPECTOR_LABEL_CLASS}>Phone Number</label>
          <input
            aria-label="Contact Phone"
            className={INSPECTOR_INPUT_CLASS}
            value={c.phone || ''}
            placeholder="+1 (555) 123-4567"
            onChange={(e) => onUpdateContent({ phone: e.target.value })}
          />
        </div>
      );
    }
    if (elementPath === 'location') {
      return (
        <div className="space-y-2" data-testid="element-editor-contact-location">
          <label className={INSPECTOR_LABEL_CLASS}>Location</label>
          <input
            aria-label="Contact Location"
            className={INSPECTOR_INPUT_CLASS}
            value={c.location || ''}
            placeholder="San Francisco, CA"
            onChange={(e) => onUpdateContent({ location: e.target.value })}
          />
        </div>
      );
    }
    if (elementPath === 'showContactForm') {
      return (
        <div className="space-y-2" data-testid="element-editor-contact-form">
          <label className="flex items-center gap-2 text-xs text-[#191A16]">
            <input
              type="checkbox"
              checked={Boolean(c.showContactForm)}
              onChange={(e) => onUpdateContent({ showContactForm: e.target.checked })}
            />
            Display direct contact inquiry notice
          </label>
        </div>
      );
    }
  }

  // 7. EDUCATION
  if (kind === 'education' && parts[0] === 'entries') {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.entries) ? c.entries : [];
    const entry = list[idx];
    if (!entry) return null;

    if (parts.length === 2) {
      const hls = Array.isArray(entry.highlights) ? entry.highlights : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-education-${idx}`}>
          <div className="space-y-1.5">
            {[
              { path: `entries.${idx}.degree`, label: 'Degree & Field', val: entry.degree },
              { path: `entries.${idx}.institution`, label: 'Institution & Grade', val: entry.institution },
              {
                path: `entries.${idx}.period`,
                label: 'Duration',
                val: `${entry.startDate} — ${entry.endDate}`,
              },
            ].map((sub) => (
              <button
                key={sub.path}
                type="button"
                onClick={() => onSelectElement(sub.path)}
                className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{sub.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{sub.val}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>
          <div className="space-y-1.5 pt-2 border-t border-[#E7E0D0]">
            <div className="flex items-center justify-between">
              <span className={INSPECTOR_LABEL_CLASS}>Academic Highlights ({hls.length})</span>
              <button
                type="button"
                onClick={() => {
                  const next = [...hls, 'Honors / Thesis highlight'];
                  updateArrayItem('entries', idx, { highlights: next });
                  onSelectElement(`entries.${idx}.highlights.${next.length - 1}`);
                }}
                className="text-[11px] font-semibold text-[#565A38] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add Highlight
              </button>
            </div>
            {hls.map((h: string, hIdx: number) => (
              <button
                key={hIdx}
                type="button"
                onClick={() => onSelectElement(`entries.${idx}.highlights.${hIdx}`)}
                className="w-full text-left p-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-[11px] truncate"
              >
                • {h}
              </button>
            ))}
          </div>
          <ChildItemActions
            listPath="entries"
            index={idx}
            total={list.length}
            label="Education Entry"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    if (parts[2] === 'degree') {
      return (
        <div className="space-y-3" data-testid={`element-editor-education-degree-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Degree</label>
            <input
              aria-label="Degree"
              className={INSPECTOR_INPUT_CLASS}
              value={entry.degree || ''}
              onChange={(e) => updateArrayItem('entries', idx, { degree: e.target.value })}
            />
          </div>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Field of Study</label>
            <input
              aria-label="Field of Study"
              className={INSPECTOR_INPUT_CLASS}
              value={entry.fieldOfStudy || ''}
              onChange={(e) => updateArrayItem('entries', idx, { fieldOfStudy: e.target.value })}
            />
          </div>
        </div>
      );
    }
    if (parts[2] === 'institution') {
      return (
        <div className="space-y-3" data-testid={`element-editor-education-institution-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Institution</label>
            <input
              aria-label="Institution"
              className={INSPECTOR_INPUT_CLASS}
              value={entry.institution || ''}
              onChange={(e) => updateArrayItem('entries', idx, { institution: e.target.value })}
            />
          </div>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Grade / GPA</label>
            <input
              aria-label="Grade"
              className={INSPECTOR_INPUT_CLASS}
              value={entry.grade || ''}
              onChange={(e) => updateArrayItem('entries', idx, { grade: e.target.value })}
            />
          </div>
        </div>
      );
    }
    if (parts[2] === 'period') {
      return (
        <div className="grid grid-cols-2 gap-2" data-testid={`element-editor-education-period-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Start Date</label>
            <input
              aria-label="Education Start Date"
              className={INSPECTOR_INPUT_CLASS}
              value={entry.startDate || ''}
              onChange={(e) => updateArrayItem('entries', idx, { startDate: e.target.value })}
            />
          </div>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>End Date</label>
            <input
              aria-label="Education End Date"
              className={INSPECTOR_INPUT_CLASS}
              value={entry.endDate || ''}
              onChange={(e) => updateArrayItem('entries', idx, { endDate: e.target.value })}
            />
          </div>
        </div>
      );
    }
    if (parts.length === 4 && parts[2] === 'highlights') {
      const hIdx = Number(parts[3]);
      const hls = Array.isArray(entry.highlights) ? entry.highlights : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-education-highlight-${idx}-${hIdx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Highlight #{hIdx + 1}</label>
            <input
              aria-label={`Highlight ${hIdx + 1}`}
              className={INSPECTOR_INPUT_CLASS}
              value={hls[hIdx] ?? ''}
              onChange={(e) => {
                const next = [...hls];
                next[hIdx] = e.target.value;
                updateArrayItem('entries', idx, { highlights: next });
              }}
            />
          </div>
          <ChildItemActions
            listPath={`entries.${idx}.highlights`}
            index={hIdx}
            total={hls.length}
            label="Highlight"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }
  }

  // 8. CERTIFICATIONS
  if (kind === 'certifications' && parts[0] === 'items') {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.items) ? c.items : [];
    const item = list[idx];
    if (!item) return null;

    if (parts.length === 2) {
      return (
        <div className="space-y-3" data-testid={`element-editor-certifications-${idx}`}>
          <div className="space-y-1.5">
            {[
              { path: `items.${idx}.name`, label: 'Certification Name', val: item.name },
              { path: `items.${idx}.issuer`, label: 'Issuing Organization', val: item.issuer },
              { path: `items.${idx}.dates`, label: 'Issue & Expiry Dates', val: item.issueDate },
              { path: `items.${idx}.credentialId`, label: 'Credential ID', val: item.credentialId || 'Optional' },
              { path: `items.${idx}.credentialUrl`, label: 'Credential URL', val: item.credentialUrl || 'Optional' },
            ].map((sub) => (
              <button
                key={sub.path}
                type="button"
                onClick={() => onSelectElement(sub.path)}
                className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{sub.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{sub.val}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>
          <ChildItemActions
            listPath="items"
            index={idx}
            total={list.length}
            label="Certification"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    const field = parts[2];
    if (field === 'name') {
      return (
        <div className="space-y-2" data-testid={`element-editor-certifications-name-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Certification Name</label>
          <input
            aria-label="Certification Name"
            className={INSPECTOR_INPUT_CLASS}
            value={item.name || ''}
            onChange={(e) => updateArrayItem('items', idx, { name: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'issuer') {
      return (
        <div className="space-y-2" data-testid={`element-editor-certifications-issuer-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Issuing Organization</label>
          <input
            aria-label="Issuing Organization"
            className={INSPECTOR_INPUT_CLASS}
            value={item.issuer || ''}
            onChange={(e) => updateArrayItem('items', idx, { issuer: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'dates') {
      return (
        <div className="grid grid-cols-2 gap-2" data-testid={`element-editor-certifications-dates-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Issue Date</label>
            <input
              aria-label="Issue Date"
              className={INSPECTOR_INPUT_CLASS}
              value={item.issueDate || ''}
              onChange={(e) => updateArrayItem('items', idx, { issueDate: e.target.value })}
            />
          </div>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Expiry Date</label>
            <input
              aria-label="Expiry Date"
              className={INSPECTOR_INPUT_CLASS}
              value={item.expiryDate || ''}
              onChange={(e) => updateArrayItem('items', idx, { expiryDate: e.target.value })}
            />
          </div>
        </div>
      );
    }
    if (field === 'credentialId') {
      return (
        <div className="space-y-2" data-testid={`element-editor-certifications-id-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Credential ID</label>
          <input
            aria-label="Credential ID"
            className={INSPECTOR_INPUT_CLASS}
            value={item.credentialId || ''}
            onChange={(e) => updateArrayItem('items', idx, { credentialId: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'credentialUrl') {
      return (
        <div className="space-y-2" data-testid={`element-editor-certifications-url-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Credential URL</label>
          <input
            aria-label="Credential URL"
            className={INSPECTOR_INPUT_CLASS}
            value={item.credentialUrl || ''}
            placeholder="https://..."
            onChange={(e) => updateArrayItem('items', idx, { credentialUrl: e.target.value })}
          />
          <FieldHint error={validateOptionalUrl(item.credentialUrl)} />
        </div>
      );
    }
  }

  // 9. SERVICES
  if (kind === 'services' && parts[0] === 'servicesList') {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.servicesList) ? c.servicesList : [];
    const srv = list[idx];
    if (!srv) return null;

    if (parts.length === 2) {
      const deliverables = Array.isArray(srv.deliverables) ? srv.deliverables : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-services-${idx}`}>
          <div className="space-y-1.5">
            {[
              { path: `servicesList.${idx}.name`, label: 'Service Title', val: srv.name },
              { path: `servicesList.${idx}.priceLabel`, label: 'Pricing', val: srv.priceLabel || 'Optional' },
              { path: `servicesList.${idx}.description`, label: 'Description', val: srv.description },
            ].map((sub) => (
              <button
                key={sub.path}
                type="button"
                onClick={() => onSelectElement(sub.path)}
                className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{sub.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{sub.val}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>
          <div className="space-y-1.5 pt-2 border-t border-[#E7E0D0]">
            <div className="flex items-center justify-between">
              <span className={INSPECTOR_LABEL_CLASS}>Deliverables ({deliverables.length})</span>
              <button
                type="button"
                onClick={() => {
                  const next = [...deliverables, 'New deliverable'];
                  updateArrayItem('servicesList', idx, { deliverables: next });
                  onSelectElement(`servicesList.${idx}.deliverables.${next.length - 1}`);
                }}
                className="text-[11px] font-semibold text-[#565A38] hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Add Deliverable
              </button>
            </div>
            {deliverables.map((d: string, dIdx: number) => (
              <button
                key={dIdx}
                type="button"
                onClick={() => onSelectElement(`servicesList.${idx}.deliverables.${dIdx}`)}
                className="w-full text-left p-1.5 rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-[11px] truncate"
              >
                • {d}
              </button>
            ))}
          </div>
          <ChildItemActions
            listPath="servicesList"
            index={idx}
            total={list.length}
            label="Service"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    if (parts[2] === 'name') {
      return (
        <div className="space-y-2" data-testid={`element-editor-services-name-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Service Title</label>
          <input
            aria-label="Service Title"
            className={INSPECTOR_INPUT_CLASS}
            value={srv.name || ''}
            onChange={(e) => updateArrayItem('servicesList', idx, { name: e.target.value })}
          />
        </div>
      );
    }
    if (parts[2] === 'priceLabel') {
      return (
        <div className="space-y-2" data-testid={`element-editor-services-price-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Pricing Label</label>
          <input
            aria-label="Service Pricing"
            className={INSPECTOR_INPUT_CLASS}
            value={srv.priceLabel || ''}
            placeholder="e.g. $2,000 / sprint"
            onChange={(e) => updateArrayItem('servicesList', idx, { priceLabel: e.target.value })}
          />
        </div>
      );
    }
    if (parts[2] === 'description') {
      return (
        <div className="space-y-2" data-testid={`element-editor-services-description-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Service Description</label>
          <textarea
            rows={4}
            aria-label="Service Description"
            className={INSPECTOR_INPUT_CLASS}
            value={srv.description || ''}
            onChange={(e) => updateArrayItem('servicesList', idx, { description: e.target.value })}
          />
        </div>
      );
    }
    if (parts.length === 4 && parts[2] === 'deliverables') {
      const dIdx = Number(parts[3]);
      const deliverables = Array.isArray(srv.deliverables) ? srv.deliverables : [];
      return (
        <div className="space-y-3" data-testid={`element-editor-services-deliverable-${idx}-${dIdx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Deliverable #{dIdx + 1}</label>
            <input
              aria-label={`Deliverable ${dIdx + 1}`}
              className={INSPECTOR_INPUT_CLASS}
              value={deliverables[dIdx] ?? ''}
              onChange={(e) => {
                const next = [...deliverables];
                next[dIdx] = e.target.value;
                updateArrayItem('servicesList', idx, { deliverables: next });
              }}
            />
          </div>
          <ChildItemActions
            listPath={`servicesList.${idx}.deliverables`}
            index={dIdx}
            total={deliverables.length}
            label="Deliverable"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }
  }

  // 10. TESTIMONIALS
  if (kind === 'testimonials' && parts[0] === 'items') {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.items) ? c.items : [];
    const item = list[idx];
    if (!item) return null;

    if (parts.length === 2) {
      return (
        <div className="space-y-3" data-testid={`element-editor-testimonials-${idx}`}>
          <div className="space-y-1.5">
            {[
              { path: `items.${idx}.authorName`, label: 'Client Name', val: item.authorName },
              { path: `items.${idx}.authorRole`, label: 'Client Role & Company', val: item.authorRole },
              { path: `items.${idx}.quote`, label: 'Testimonial Content', val: item.quote },
              { path: `items.${idx}.avatarUrl`, label: 'Client Image', val: item.avatarUrl || 'Optional' },
              { path: `items.${idx}.rating`, label: 'Rating (1–5)', val: item.rating ? `${item.rating}/5` : '5/5' },
            ].map((sub) => (
              <button
                key={sub.path}
                type="button"
                onClick={() => onSelectElement(sub.path)}
                className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{sub.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{sub.val}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>
          <ChildItemActions
            listPath="items"
            index={idx}
            total={list.length}
            label="Testimonial"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    const field = parts[2];
    if (field === 'authorName') {
      return (
        <div className="space-y-2" data-testid={`element-editor-testimonials-authorName-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Client Name</label>
          <input
            aria-label="Client Name"
            className={INSPECTOR_INPUT_CLASS}
            value={item.authorName || ''}
            onChange={(e) => updateArrayItem('items', idx, { authorName: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'authorRole') {
      return (
        <div className="space-y-3" data-testid={`element-editor-testimonials-authorRole-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Client Role</label>
            <input
              aria-label="Client Role"
              className={INSPECTOR_INPUT_CLASS}
              value={item.authorRole || ''}
              onChange={(e) => updateArrayItem('items', idx, { authorRole: e.target.value })}
            />
          </div>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Company</label>
            <input
              aria-label="Client Company"
              className={INSPECTOR_INPUT_CLASS}
              value={item.company || ''}
              onChange={(e) => updateArrayItem('items', idx, { company: e.target.value })}
            />
          </div>
        </div>
      );
    }
    if (field === 'quote') {
      return (
        <div className="space-y-2" data-testid={`element-editor-testimonials-quote-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Testimonial Content</label>
          <textarea
            rows={5}
            aria-label="Testimonial Content"
            className={INSPECTOR_INPUT_CLASS}
            value={item.quote || ''}
            onChange={(e) => updateArrayItem('items', idx, { quote: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'avatarUrl') {
      return (
        <div className="space-y-2" data-testid={`element-editor-testimonials-avatarUrl-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Client Image URL</label>
          <input
            aria-label="Client Image URL"
            className={INSPECTOR_INPUT_CLASS}
            value={item.avatarUrl || ''}
            onChange={(e) => updateArrayItem('items', idx, { avatarUrl: e.target.value })}
          />
          <FieldHint error={validateOptionalUrl(item.avatarUrl)} />
          {renderUploadButton('Upload Client Photo', (url) =>
            updateArrayItem('items', idx, { avatarUrl: url })
          )}
        </div>
      );
    }
    if (field === 'rating') {
      return (
        <div className="space-y-2" data-testid={`element-editor-testimonials-rating-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Rating (1 to 5)</label>
          <input
            type="number"
            min={1}
            max={5}
            aria-label="Testimonial Rating"
            className={INSPECTOR_INPUT_CLASS}
            value={item.rating ?? 5}
            onChange={(e) =>
              updateArrayItem('items', idx, {
                rating: Math.max(1, Math.min(5, Number(e.target.value) || 5)),
              })
            }
          />
        </div>
      );
    }
  }

  // 11. SOCIAL LINKS
  if (kind === 'social-links' && parts[0] === 'links' && parts.length === 2) {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.links) ? c.links : [];
    const link = list[idx];
    if (!link) return null;
    return (
      <div className="space-y-3" data-testid={`element-editor-social-links-${idx}`}>
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Platform</label>
          <input
            aria-label="Social Platform"
            className={INSPECTOR_INPUT_CLASS}
            value={link.platform || ''}
            onChange={(e) => updateArrayItem('links', idx, { platform: e.target.value })}
          />
        </div>
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Display Label</label>
          <input
            aria-label="Display Label"
            className={INSPECTOR_INPUT_CLASS}
            value={link.label || ''}
            placeholder={link.platform || 'Label'}
            onChange={(e) => updateArrayItem('links', idx, { label: e.target.value })}
          />
        </div>
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>URL</label>
          <input
            aria-label="Social URL"
            className={INSPECTOR_INPUT_CLASS}
            value={link.url || ''}
            onChange={(e) => updateArrayItem('links', idx, { url: e.target.value })}
          />
          <FieldHint error={validateOptionalUrl(link.url)} />
        </div>
        <ChildItemActions
          listPath="links"
          index={idx}
          total={list.length}
          label="Link"
          onReorderChildList={onReorderChildList}
          onDuplicateChildItem={onDuplicateChildItem}
          onRemoveChildItem={onRemoveChildItem}
        />
      </div>
    );
  }

  // 12. IMAGE GALLERY
  if (kind === 'image-gallery' && parts[0] === 'images') {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.images) ? c.images : [];
    const img = list[idx];
    if (!img) return null;

    if (parts.length === 2) {
      return (
        <div className="space-y-3" data-testid={`element-editor-gallery-${idx}`}>
          <div className="space-y-1.5">
            {[
              { path: `images.${idx}.url`, label: 'Image & Alt Text', val: img.alt || img.url },
              { path: `images.${idx}.caption`, label: 'Caption', val: img.caption || 'Optional' },
            ].map((sub) => (
              <button
                key={sub.path}
                type="button"
                onClick={() => onSelectElement(sub.path)}
                className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{sub.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{sub.val}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>
          <ChildItemActions
            listPath="images"
            index={idx}
            total={list.length}
            label="Image"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    if (parts[2] === 'url') {
      return (
        <div className="space-y-3" data-testid={`element-editor-gallery-url-${idx}`}>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Image URL</label>
            <input
              aria-label="Gallery Image URL"
              className={INSPECTOR_INPUT_CLASS}
              value={img.url || ''}
              onChange={(e) => updateArrayItem('images', idx, { url: e.target.value })}
            />
            <FieldHint error={validateOptionalUrl(img.url)} />
            {renderUploadButton('Upload Gallery Photo', (url) =>
              updateArrayItem('images', idx, { url })
            )}
          </div>
          <div>
            <label className={INSPECTOR_LABEL_CLASS}>Alt Text</label>
            <input
              aria-label="Image Alt Text"
              className={INSPECTOR_INPUT_CLASS}
              value={img.alt || ''}
              onChange={(e) => updateArrayItem('images', idx, { alt: e.target.value })}
            />
          </div>
        </div>
      );
    }
    if (parts[2] === 'caption') {
      return (
        <div className="space-y-2" data-testid={`element-editor-gallery-caption-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Caption</label>
          <input
            aria-label="Image Caption"
            className={INSPECTOR_INPUT_CLASS}
            value={img.caption || ''}
            onChange={(e) => updateArrayItem('images', idx, { caption: e.target.value })}
          />
        </div>
      );
    }
  }

  // 13. ACHIEVEMENTS
  if (kind === 'achievements' && parts[0] === 'items') {
    const idx = Number(parts[1]);
    const list = Array.isArray(c.items) ? c.items : [];
    const item = list[idx];
    if (!item) return null;

    if (parts.length === 2) {
      return (
        <div className="space-y-3" data-testid={`element-editor-achievements-${idx}`}>
          <div className="space-y-1.5">
            {[
              { path: `items.${idx}.title`, label: 'Achievement Title', val: item.title },
              { path: `items.${idx}.issuer`, label: 'Issuer', val: item.issuer || 'Optional' },
              { path: `items.${idx}.date`, label: 'Date', val: item.date || 'Optional' },
              { path: `items.${idx}.description`, label: 'Description', val: item.description },
            ].map((sub) => (
              <button
                key={sub.path}
                type="button"
                onClick={() => onSelectElement(sub.path)}
                className="w-full text-left p-2 rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 hover:border-[#777B52] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#191A16]">{sub.label}</p>
                  <p className="text-[10px] text-[#615F52] truncate">{sub.val}</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[#8E8B7A] shrink-0" />
              </button>
            ))}
          </div>
          <ChildItemActions
            listPath="items"
            index={idx}
            total={list.length}
            label="Achievement"
            onReorderChildList={onReorderChildList}
            onDuplicateChildItem={onDuplicateChildItem}
            onRemoveChildItem={onRemoveChildItem}
          />
        </div>
      );
    }

    const field = parts[2];
    if (field === 'title') {
      return (
        <div className="space-y-2" data-testid={`element-editor-achievements-title-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Achievement Title</label>
          <input
            aria-label="Achievement Title"
            className={INSPECTOR_INPUT_CLASS}
            value={item.title || ''}
            onChange={(e) => updateArrayItem('items', idx, { title: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'issuer') {
      return (
        <div className="space-y-2" data-testid={`element-editor-achievements-issuer-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Issuer</label>
          <input
            aria-label="Achievement Issuer"
            className={INSPECTOR_INPUT_CLASS}
            value={item.issuer || ''}
            onChange={(e) => updateArrayItem('items', idx, { issuer: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'date') {
      return (
        <div className="space-y-2" data-testid={`element-editor-achievements-date-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Date</label>
          <input
            aria-label="Achievement Date"
            className={INSPECTOR_INPUT_CLASS}
            value={item.date || ''}
            onChange={(e) => updateArrayItem('items', idx, { date: e.target.value })}
          />
        </div>
      );
    }
    if (field === 'description') {
      return (
        <div className="space-y-2" data-testid={`element-editor-achievements-description-${idx}`}>
          <label className={INSPECTOR_LABEL_CLASS}>Description</label>
          <textarea
            rows={4}
            aria-label="Achievement Description"
            className={INSPECTOR_INPUT_CLASS}
            value={item.description || ''}
            onChange={(e) => updateArrayItem('items', idx, { description: e.target.value })}
          />
        </div>
      );
    }
  }

  // 14. RICH TEXT
  if (kind === 'rich-text' && elementPath === 'body') {
    return (
      <div className="space-y-3" data-testid="element-editor-rich-text-body">
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Format</label>
          <select
            aria-label="Rich Text Format"
            className={INSPECTOR_INPUT_CLASS}
            value={c.format || 'markdown'}
            onChange={(e) => onUpdateContent({ format: e.target.value })}
          >
            <option value="markdown">Markdown</option>
            <option value="plain">Plain Text</option>
          </select>
        </div>
        <div>
          <label className={INSPECTOR_LABEL_CLASS}>Content Body</label>
          <textarea
            rows={8}
            aria-label="Rich Text Body"
            className={INSPECTOR_INPUT_CLASS}
            value={c.body || ''}
            onChange={(e) => onUpdateContent({ body: e.target.value })}
          />
          <FieldHint error={!String(c.body || '').trim() ? 'Body text is required.' : null} />
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8] text-xs text-[#615F52]">
      Select a child element on the canvas or return to section view.
    </div>
  );
};
