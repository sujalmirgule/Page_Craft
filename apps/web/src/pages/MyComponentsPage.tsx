import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, Loader2, Plus, Search, Star, Trash2, X } from 'lucide-react';
import type { CustomComponentDefinition, FreeformElementType } from '@pagecraft/types';
import { createDefaultFreeformElement, FREEFORM_ELEMENT_REGISTRY } from '@pagecraft/schema';
import { FreeformCanvasRenderer } from '@pagecraft/components';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export const MyComponentsPage: React.FC = () => {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [compCategory, setCompCategory] = useState('Cards');
  const [baseType, setBaseType] = useState<FreeformElementType>('card');
  const [headingText, setHeadingText] = useState('Featured Case Study');
  const [bodyText, setBodyText] = useState('Concise impact highlight reusable across portfolios.');
  const [saving, setSaving] = useState(false);

  const componentsQuery = useQuery({
    queryKey: ['my-components', search, category, favoritesOnly],
    queryFn: () => {
      const p = new URLSearchParams();
      if (search.trim()) p.set('search', search.trim());
      if (category !== 'all') p.set('category', category);
      if (favoritesOnly) p.set('favorite', 'true');
      return apiRequest<CustomComponentDefinition[]>(`/components?${p.toString()}`);
    },
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const el = createDefaultFreeformElement(baseType, `cmp-${Date.now()}`, 0);
      el.content = {
        ...el.content,
        heading: headingText,
        text: headingText,
        body: bodyText,
      };
      await apiRequest('/components', {
        method: 'POST',
        body: {
          name: name.trim(),
          description: description.trim(),
          category: compCategory,
          elements: [el],
        },
      });
      notify('success', 'Saved to My Components', 'Reusable independently across any portfolio.');
      setCreateOpen(false);
      setName('');
      setDescription('');
      await componentsQuery.refetch();
    } catch (err: any) {
      notify('error', 'Could not create component', err?.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleFavorite = async (comp: CustomComponentDefinition) => {
    try {
      await apiRequest(`/components/${comp.id}`, {
        method: 'PATCH',
        body: { favorite: !comp.favorite },
      });
      await componentsQuery.refetch();
    } catch (err: any) {
      notify('error', 'Update failed', err?.message);
    }
  };

  const handleDuplicate = async (compId: string) => {
    try {
      await apiRequest(`/components/${compId}/duplicate`, { method: 'POST' });
      notify('success', 'Component duplicated');
      await componentsQuery.refetch();
    } catch (err: any) {
      notify('error', 'Duplicate failed', err?.message);
    }
  };

  const handleDelete = async (compId: string) => {
    try {
      await apiRequest(`/components/${compId}`, { method: 'DELETE' });
      notify('success', 'Deleted from library', 'Existing inserted instances remain untouched.');
      await componentsQuery.refetch();
    } catch (err: any) {
      notify('error', 'Delete failed', err?.message);
    }
  };

  const items = componentsQuery.data || [];

  return (
    <AppShell>
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center px-3 py-0.5 rounded-full bg-[#777B52]/15 text-[#777B52] text-[11px] font-semibold">
              Personal Reusable Library
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] mt-1">My Components</h1>
            <p className="text-xs text-[#4D4F40] mt-1">
              Build reusable cards, headers, and sections. Inserting creates an independent copy so updates never break older portfolios.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" /> New Component
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['all', 'General', 'Cards', 'Headers', 'Credentials', 'Projects'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                  category === c ? 'bg-[#777B52] text-[#FFF8E8]' : 'bg-[#FFFDF7] border border-[#E7E0D0] text-[#4D4F40]'
                }`}
              >
                {c === 'all' ? 'All Categories' : c}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                favoritesOnly ? 'bg-[#191A16] text-[#F4D76B] border-[#191A16]' : 'bg-[#FFFDF7] border-[#E7E0D0]'
              }`}
            >
              <Star className="w-3.5 h-3.5" /> Favorites
            </button>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#8E907E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search components..."
              className="w-full rounded-full border border-[#E7E0D0] bg-[#FFFDF7] pl-9 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {componentsQuery.isLoading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#4D4F40]">
            <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading your component library...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#777B52]/40 bg-[#FFFDF7] p-12 text-center space-y-3">
            <h2 className="font-editorial text-2xl text-[#191A16]">No custom components saved yet</h2>
            <p className="text-xs text-[#4D4F40] max-w-md mx-auto">
              Create reusable components here or group elements directly inside the Hybrid Portfolio Canvas to reuse across portfolios.
            </p>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="px-5 py-2 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
            >
              Create First Component
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((comp) => (
              <div key={comp.id} className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] overflow-hidden flex flex-col justify-between shadow-sm">
                <div className="h-44 bg-[#F5EFE0] border-b border-[#E7E0D0] overflow-hidden pointer-events-none p-2">
                  <div className="scale-[0.6] origin-top-left w-[166%]">
                    <FreeformCanvasRenderer elements={comp.elements} />
                  </div>
                </div>
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#777B52]">{comp.category}</span>
                      <h3 className="font-semibold text-base text-[#191A16]">{comp.name}</h3>
                      {comp.description && <p className="text-xs text-[#4D4F40] mt-0.5">{comp.description}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(comp)}
                      className="p-1.5 rounded-full hover:bg-[#F5EFE0]"
                      title="Toggle favorite"
                    >
                      <Star className={`w-4 h-4 ${comp.favorite ? 'fill-[#F4D76B] text-[#191A16]' : 'text-[#8E907E]'}`} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E7E0D0] text-xs">
                    <span className="text-[#6B6D5E]">{comp.elements.length} element(s)</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(comp.id)}
                        className="p-1.5 rounded-full border border-[#E7E0D0] hover:bg-[#F5EFE0]"
                        title="Duplicate component"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(comp.id)}
                        className="p-1.5 rounded-full border border-[#E7E0D0] hover:text-rose-700"
                        title="Delete component"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-[#FFFDF7] border border-[#E7E0D0] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#191A16]">Create Reusable Component</h2>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input
              required
              placeholder="Component Name (e.g. My Project Card)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#E7E0D0] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={compCategory}
                onChange={(e) => setCompCategory(e.target.value)}
                className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
              >
                <option>Cards</option>
                <option>Headers</option>
                <option>Credentials</option>
                <option>Projects</option>
                <option>General</option>
              </select>
              <select
                value={baseType}
                onChange={(e) => setBaseType(e.target.value as FreeformElementType)}
                className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
              >
                {FREEFORM_ELEMENT_REGISTRY.map((entry) => (
                  <option key={entry.type} value={entry.type}>{entry.label}</option>
                ))}
              </select>
            </div>
            <input
              placeholder="Heading / Title Content"
              value={headingText}
              onChange={(e) => setHeadingText(e.target.value)}
              className="w-full rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              placeholder="Body description"
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="w-full rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
            />
            <input
              placeholder="Library description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
            >
              {saving ? 'Saving...' : 'Save to My Components'}
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
};
