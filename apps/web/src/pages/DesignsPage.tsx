import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Check,
  Eye,
  Layers,
  Monitor,
  Palette,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from 'lucide-react';
import type { BreakpointKey, PortfolioDocument } from '@pagecraft/types';
import { DynamicPortfolioRenderer } from '@pagecraft/components';
import { BREAKPOINT_CONFIG } from '@pagecraft/theme-engine';
import { normalizeSlug } from '@pagecraft/validation';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

const CATEGORY_FILTER_CHIPS = [
  { id: 'all', label: 'All Styles' },
  { id: 'developer', label: 'Developer' },
  { id: 'designer', label: 'Designer' },
  { id: 'creative', label: 'Creative' },
  { id: 'professional', label: 'Professional' },
  { id: 'student', label: 'Student' },
  { id: 'business', label: 'Business' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
] as const;

function extractSectionSummary(design: any): string[] {
  const pages = design?.designSnapshot?.pages;
  if (!Array.isArray(pages)) return [];
  const types = new Set<string>();
  for (const p of pages) {
    if (Array.isArray(p.blocks)) {
      for (const b of p.blocks) {
        if (b?.type) {
          types.add(b.type === 'header' ? 'hero' : b.type);
        }
      }
    }
  }
  return Array.from(types);
}

function toPreviewPortfolio(design: any): PortfolioDocument {
  return {
    id: design._id || 'preview',
    schemaVersion: 1,
    ownerId: String(design.authorId || 'pagecraft-official'),
    workspaceId: String(design.workspaceId || 'pagecraft-official-ws'),
    slug: design.slug || 'preview',
    title: design.title || 'Template Preview',
    isPublished: false,
    settings: { allowSearchIndexing: false },
    seo: { metaTitle: design.title || 'Preview', metaDescription: design.description || '' },
    theme: design.designSnapshot?.theme,
    navigation: design.designSnapshot?.navigation || { showNavbar: true, sticky: true, links: [] },
    pages: Array.isArray(design.designSnapshot?.pages) ? design.designSnapshot.pages : [],
    createdAt: design.createdAt || new Date().toISOString(),
    updatedAt: design.updatedAt || new Date().toISOString(),
  };
}

export const DesignsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, activeWorkspaceId } = useAuthStore();
  const { notify } = useToast();

  const [tab, setTab] = useState<'marketplace' | 'mine'>('marketplace');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Preview Modal state
  const [previewDesign, setPreviewDesign] = useState<any | null>(null);
  const [previewBreakpoint, setPreviewBreakpoint] = useState<BreakpointKey>('desktop');
  const [previewPageId, setPreviewPageId] = useState<string | undefined>(undefined);

  // Contribute Modal state
  const [contributeOpen, setContributeOpen] = useState(false);
  const [sourcePortfolioId, setSourcePortfolioId] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [visibility, setVisibility] = useState<'free' | 'paid' | 'private'>('free');
  const [priceInr, setPriceInr] = useState(299);

  // Apply Template Workflow Modal state
  const [applyTarget, setApplyTarget] = useState<any | null>(null);
  const [applyMode, setApplyMode] = useState<'new' | 'existing'>('new');
  const [applyTitle, setApplyTitle] = useState('');
  const [applySlug, setApplySlug] = useState('');
  const [existingPortfolioId, setExistingPortfolioId] = useState('');
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [applying, setApplying] = useState(false);

  const galleryQuery = useQuery({
    queryKey: ['designs', visibilityFilter, categoryFilter, searchQuery],
    queryFn: () => {
      const params = new URLSearchParams();
      if (visibilityFilter !== 'all') params.set('visibility', visibilityFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const qs = params.toString();
      return apiRequest<any[]>(`/designs${qs ? `?${qs}` : ''}`, { skipAuthRetry: true });
    },
  });

  const mineQuery = useQuery({
    queryKey: ['designs-mine', user?.id],
    queryFn: () => apiRequest<{ contributed: any[]; purchases: any[] }>('/designs/mine'),
    enabled: Boolean(user && tab === 'mine'),
  });

  const myPortfoliosQuery = useQuery({
    queryKey: ['portfolios-for-design-ops', activeWorkspaceId, user?.id],
    queryFn: () => apiRequest<any[]>('/portfolios'),
    enabled: Boolean(user && (contributeOpen || applyTarget)),
  });

  const openPreview = (design: any) => {
    setPreviewDesign(design);
    setPreviewBreakpoint('desktop');
    const pages = design?.designSnapshot?.pages || [];
    const home = pages.find((p: any) => p.isHomePage) || pages[0];
    setPreviewPageId(home?.id);
  };

  const openUseTemplateModal = (design: any) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setPreviewDesign(null);
    setApplyTarget(design);
    setApplyMode('new');
    setApplyTitle(design.title || 'My Portfolio');
    setApplySlug(`${normalizeSlug(design.slug || design.title)}-${Date.now().toString(36).slice(-4)}`);
    setExistingPortfolioId('');
    setConfirmOverwrite(false);
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/designs/contribute', {
        method: 'POST',
        body: {
          portfolioId: sourcePortfolioId,
          title,
          description: desc,
          category: 'software-engineer',
          visibility,
          priceInr: visibility === 'paid' ? Number(priceInr) : 0,
        },
      });
      notify('success', 'Reusable Design published', 'Creators retain 70% revenue on paid designs.');
      setContributeOpen(false);
      await galleryQuery.refetch();
      if (tab === 'mine') await mineQuery.refetch();
    } catch (err: any) {
      notify('error', 'Contribution failed', err?.message);
    }
  };

  const handleApplyDesign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget) return;
    setApplying(true);
    try {
      if (applyMode === 'existing') {
        if (!existingPortfolioId) {
          notify('error', 'Select target portfolio', 'Choose which portfolio should receive this template.');
          return;
        }
        if (!confirmOverwrite) {
          notify('error', 'Confirmation required', 'Please confirm replacing the selected portfolio layout and theme.');
          return;
        }
        const updated = await apiRequest<any>(
          `/designs/${applyTarget._id}/apply-to-portfolio/${existingPortfolioId}`,
          {
            method: 'POST',
            body: { confirmOverwrite: true },
          }
        );
        notify('success', 'Template applied cleanly', 'Your previous state was backed up in Version History.');
        setApplyTarget(null);
        navigate(`/editor/${updated._id || existingPortfolioId}`);
      } else {
        if (!activeWorkspaceId) {
          notify('error', 'No active workspace selected');
          return;
        }
        const created = await apiRequest<any>(`/designs/${applyTarget._id}/apply`, {
          method: 'POST',
          body: {
            workspaceId: activeWorkspaceId,
            slug: normalizeSlug(applySlug),
            title: applyTitle.trim() || applyTarget.title,
          },
        });
        notify('success', 'Independent portfolio created from template!');
        setApplyTarget(null);
        navigate(`/editor/${created._id}`);
      }
    } catch (err: any) {
      if (err?.code === 'PURCHASE_REQUIRED') {
        try {
          await apiRequest(`/designs/${applyTarget._id}/purchase-order`, { method: 'POST' });
        } catch (payErr: any) {
          notify('error', 'Paid design checkout required', payErr?.message);
        }
      } else {
        notify('error', 'Could not apply template', err?.message);
      }
    } finally {
      setApplying(false);
    }
  };

  const designs = galleryQuery.data || [];
  const userPortfolios = useMemo(
    () => (myPortfoliosQuery.data || []).filter((p) => !p.isDeleted),
    [myPortfoliosQuery.data]
  );

  const previewPortfolioDoc = useMemo(
    () => (previewDesign ? toPreviewPortfolio(previewDesign) : null),
    [previewDesign]
  );

  return (
    <AppShell>
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] flex items-center gap-2.5">
              <Palette className="w-6 h-6 text-[#777B52]" /> Reusable Designs Marketplace
            </h1>
            <p className="text-xs text-[#4D4F40] mt-1">
              Explore distinct, complete portfolio templates and community designs. Applying creates an independent editable portfolio copy.
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => setContributeOpen(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm shrink-0"
            >
              <Plus className="w-4 h-4" /> Contribute Design
            </button>
          )}
        </div>

        {/* Top Marketplace / Mine Tabs + Search + Access Tier */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E7E0D0] pb-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('marketplace')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
                tab === 'marketplace'
                  ? 'bg-[#777B52] text-[#FFF8E8]'
                  : 'text-[#4D4F40] hover:bg-[#F5EFE0]'
              }`}
            >
              Portfolio Templates & Designs
            </button>
            <button
              type="button"
              onClick={() => navigate('/resumes/templates')}
              className="px-4 py-1.5 rounded-full text-xs font-semibold text-[#4D4F40] hover:bg-[#F5EFE0] border border-[#E7E0D0]"
            >
              Resume Templates (12)
            </button>
            {user && (
              <button
                type="button"
                onClick={() => setTab('mine')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
                  tab === 'mine'
                    ? 'bg-[#777B52] text-[#FFF8E8]'
                    : 'text-[#4D4F40] hover:bg-[#F5EFE0]'
                }`}
              >
                My Contributed & Purchased
              </button>
            )}
          </div>

          {tab === 'marketplace' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-[#8E8B7A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search templates or tags..."
                  aria-label="Search designs"
                  className="w-full rounded-full border border-[#E7E0D0] bg-[#FFFDF7] pl-9 pr-4 py-1.5 text-xs text-[#191A16] placeholder:text-[#8E8B7A] focus:border-[#777B52] focus:outline-none"
                />
              </div>
              <select
                value={visibilityFilter}
                onChange={(e) => setVisibilityFilter(e.target.value)}
                aria-label="Pricing and visibility filter"
                className="rounded-full border border-[#E7E0D0] bg-[#FFFDF7] px-3.5 py-1.5 text-xs text-[#191A16]"
              >
                <option value="all">All Pricing</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
                {user && <option value="private">Private (Mine)</option>}
              </select>
            </div>
          )}
        </div>

        {/* Category & Style Filters */}
        {tab === 'marketplace' && (
          <div className="flex flex-wrap items-center gap-1.5" data-testid="designs-category-filters">
            {CATEGORY_FILTER_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                data-testid={`designs-filter-${chip.id}`}
                onClick={() => setCategoryFilter(chip.id)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                  categoryFilter === chip.id
                    ? 'border-[#191A16] bg-[#191A16] text-[#FFF8E8]'
                    : 'border-[#E7E0D0] bg-[#FFFDF7] text-[#4D4F40] hover:border-[#777B52]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}

        {/* Marketplace Cards */}
        {tab === 'marketplace' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="designs-grid">
            {galleryQuery.isLoading ? (
              <div className="col-span-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-12 text-center text-xs text-[#4D4F40]">
                Loading curated portfolio templates...
              </div>
            ) : designs.length === 0 ? (
              <div className="col-span-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-12 text-center space-y-2">
                <p className="text-sm font-semibold text-[#191A16]">
                  No reusable designs match this filter yet.
                </p>
                <p className="text-xs text-[#4D4F40]">
                  {visibilityFilter === 'paid'
                    ? 'Creators can list paid designs (70% creator / 30% Pagecraft revenue share) via Contribute Design.'
                    : 'Try clearing your search or switching category filters.'}
                </p>
              </div>
            ) : (
              designs.map((d) => {
                const sections = extractSectionSummary(d);
                const theme = d.designSnapshot?.theme;
                const pageCount = Array.isArray(d.designSnapshot?.pages) ? d.designSnapshot.pages.length : 1;

                return (
                  <article
                    key={d._id}
                    data-testid={`design-card-${d.templateKey || d.slug}`}
                    className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] overflow-hidden flex flex-col justify-between hover:border-[#777B52] hover:shadow-editorial transition-all"
                  >
                    <div>
                      {/* Thumbnail & Live Theme Preview Strip */}
                      <button
                        type="button"
                        onClick={() => openPreview(d)}
                        className="w-full text-left relative aspect-[16/10] overflow-hidden group block bg-[#191A16]"
                      >
                        {d.thumbnailUrl ? (
                          <img
                            src={d.thumbnailUrl}
                            alt={`${d.title} preview`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center p-6"
                            style={{
                              backgroundColor: theme?.colorPalette?.background || '#191A16',
                              color: theme?.colorPalette?.text || '#FFF8E8',
                            }}
                          >
                            <span className="font-editorial text-xl">{d.title}</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-[#191A16]/85 via-[#191A16]/25 to-transparent" />
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              d.visibility === 'paid'
                                ? 'bg-[#F4D76B] text-[#191A16]'
                                : d.visibility === 'private'
                                  ? 'bg-[#191A16] text-[#FFF8E8]'
                                  : 'bg-[#777B52] text-[#FFF8E8]'
                            }`}
                          >
                            {d.visibility === 'paid' ? `₹${d.priceInr}` : d.visibility}
                          </span>
                          {d.isOfficialTemplate && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FFF8E8]/90 text-[#191A16]">
                              Official Template
                            </span>
                          )}
                        </div>
                        {theme?.colorPalette && (
                          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-[#FFF8E8]">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <span
                                className="w-3 h-3 rounded-full border border-white/40"
                                style={{ backgroundColor: theme.colorPalette.primary }}
                              />
                              <span
                                className="w-3 h-3 rounded-full border border-white/40"
                                style={{ backgroundColor: theme.colorPalette.background }}
                              />
                              {theme.darkMode ? 'Dark' : 'Light'} • {pageCount}{' '}
                              {pageCount === 1 ? 'Page' : 'Pages'}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-[#FFFDF7]/90 text-[#191A16] text-[10px] font-semibold opacity-95 group-hover:bg-[#F4D76B]">
                              Live Preview
                            </span>
                          </div>
                        )}
                      </button>

                      {/* Card Details */}
                      <div className="p-5 space-y-3">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-editorial text-xl text-[#191A16]">{d.title}</h3>
                            <span className="text-[11px] text-[#615F52] shrink-0">
                              {d.useCount || 0} uses
                            </span>
                          </div>
                          <p className="text-xs text-[#4D4F40] mt-1 line-clamp-2">{d.description}</p>
                        </div>

                        {d.audience && (
                          <p className="text-[11px] text-[#565A38] font-medium">
                            Ideal for: {d.audience}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-1">
                          {sections.slice(0, 6).map((sec) => (
                            <span
                              key={sec}
                              className="px-2 py-0.5 rounded-md bg-[#F5EFE0] border border-[#E7E0D0] text-[10px] font-medium text-[#3D3C34] capitalize"
                            >
                              {sec.replace('-', ' ')}
                            </span>
                          ))}
                          {sections.length > 6 && (
                            <span className="px-2 py-0.5 rounded-md bg-[#FFF8E8] text-[10px] text-[#615F52]">
                              +{sections.length - 6} more
                            </span>
                          )}
                        </div>

                        <p className="text-[10px] text-[#8E8B7A]">Owner: {d.authorName}</p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="px-5 pb-5 pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        data-testid={`design-preview-btn-${d.templateKey || d.slug}`}
                        onClick={() => openPreview(d)}
                        className="flex-1 py-2.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] hover:border-[#777B52] text-[#191A16] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`design-use-btn-${d.templateKey || d.slug}`}
                        onClick={() => openUseTemplateModal(d)}
                        className="flex-1 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{d.visibility === 'paid' ? `Unlock ₹${d.priceInr}` : 'Use Template'}</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* My Contributed & Purchased */}
        {tab === 'mine' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(mineQuery.data?.contributed || []).length === 0 &&
            (mineQuery.data?.purchases || []).length === 0 ? (
              <div className="col-span-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-10 text-center text-xs text-[#4D4F40]">
                You have not contributed or purchased any designs yet.
              </div>
            ) : (
              (mineQuery.data?.contributed || []).map((d: any) => (
                <div key={d._id} className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-3 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-sm text-[#191A16]">{d.title}</span>
                    <span className="uppercase text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5EFE0] text-[#777B52]">
                      {d.visibility}
                    </span>
                  </div>
                  <p className="text-[#4D4F40]">{d.description}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openPreview(d)}
                      className="px-4 py-1.5 rounded-full border border-[#E7E0D0] text-[#191A16] font-semibold"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => openUseTemplateModal(d)}
                      className="px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] font-semibold"
                    >
                      Use Template
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Full Live Template Preview Modal (Desktop / Tablet / Mobile via DynamicPortfolioRenderer) */}
        {previewDesign && previewPortfolioDoc && (
          <div
            className="fixed inset-0 z-50 bg-[#191A16]/70 backdrop-blur-sm flex flex-col p-3 sm:p-6"
            data-testid="template-preview-modal"
          >
            <div className="w-full max-w-6xl mx-auto flex-1 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] shadow-2xl overflow-hidden flex flex-col">
              {/* Preview Header */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-[#E7E0D0] bg-[#FFF8E8] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-editorial text-xl text-[#191A16] truncate">
                      {previewDesign.title}
                    </h2>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F5EFE0] border border-[#E7E0D0] text-[#565A38] font-semibold">
                      {previewDesign.designSnapshot?.theme?.darkMode ? 'Dark' : 'Light'} •{' '}
                      {previewDesign.designSnapshot?.theme?.fontFamily?.split(',')[0]}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4D4F40] truncate">{previewDesign.description}</p>
                </div>

                {/* Responsive Preview Switcher */}
                <div className="flex items-center gap-1 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] p-1">
                  {(
                    [
                      { key: 'desktop', icon: Monitor, label: 'Desktop' },
                      { key: 'tablet', icon: Tablet, label: 'Tablet' },
                      { key: 'mobile', icon: Smartphone, label: 'Mobile' },
                    ] as const
                  ).map((bp) => {
                    const Icon = bp.icon;
                    return (
                      <button
                        key={bp.key}
                        type="button"
                        data-testid={`preview-bp-${bp.key}`}
                        onClick={() => setPreviewBreakpoint(bp.key)}
                        className={`px-3 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                          previewBreakpoint === bp.key
                            ? 'bg-[#191A16] text-[#FFF8E8]'
                            : 'text-[#615F52] hover:text-[#191A16]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{bp.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="preview-use-template-btn"
                    onClick={() => openUseTemplateModal(previewDesign)}
                    className="px-4 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Use Template</span>
                  </button>
                  <button
                    type="button"
                    data-testid="preview-close-btn"
                    onClick={() => setPreviewDesign(null)}
                    className="px-3 py-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-xs font-medium text-[#4D4F40] hover:text-[#191A16] inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Back
                  </button>
                </div>
              </div>

              {/* Included Sections Metadata Strip */}
              <div className="px-4 sm:px-6 py-2 border-b border-[#E7E0D0] bg-[#FFFDF7] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#615F52]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#777B52]" />
                  <span className="font-semibold text-[#191A16]">Sections:</span>
                  {extractSectionSummary(previewDesign).map((s) => (
                    <span key={s} className="px-2 py-0.5 rounded bg-[#F5EFE0] text-[#3D3C34] capitalize">
                      {s.replace('-', ' ')}
                    </span>
                  ))}
                </div>
                {previewDesign.audience && <span>Audience: {previewDesign.audience}</span>}
              </div>

              {/* Live Rendered Portfolio Viewport */}
              <div className="flex-1 overflow-y-auto bg-[#EAE2CE] p-4 sm:p-6 flex justify-center">
                <div
                  data-testid="preview-viewport-frame"
                  data-breakpoint={previewBreakpoint}
                  className="w-full rounded-2xl border border-[#D8CBB1] shadow-editorial-lg overflow-hidden h-fit transition-all duration-200"
                  style={{
                    maxWidth: BREAKPOINT_CONFIG[previewBreakpoint].previewWidthPx
                      ? `${BREAKPOINT_CONFIG[previewBreakpoint].previewWidthPx}px`
                      : '1040px',
                  }}
                >
                  <DynamicPortfolioRenderer
                    portfolio={previewPortfolioDoc}
                    activePageId={previewPageId}
                    breakpoint={previewBreakpoint}
                    onNavigatePage={(pageId) => setPreviewPageId(pageId)}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Use Template Workflow Modal (Create New OR Apply to Existing Portfolio) */}
        {applyTarget && (
          <div
            className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4"
            data-testid="use-template-modal"
          >
            <form
              onSubmit={handleApplyDesign}
              className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex justify-between items-center border-b border-[#E7E0D0] pb-2">
                <div>
                  <h2 className="font-editorial text-2xl text-[#191A16]">
                    Use "{applyTarget.title}"
                  </h2>
                  <p className="text-[11px] text-[#615F52]">
                    Creates an independent editable copy. The source template stays unchanged.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setApplyTarget(null)}
                  className="text-xs text-[#4D4F40] hover:text-[#191A16]"
                >
                  Close
                </button>
              </div>

              {userPortfolios.length > 0 && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F5EFE0]">
                  <button
                    type="button"
                    data-testid="apply-mode-new"
                    onClick={() => setApplyMode('new')}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                      applyMode === 'new'
                        ? 'bg-[#FFFDF7] text-[#191A16] shadow-sm'
                        : 'text-[#615F52]'
                    }`}
                  >
                    New Portfolio
                  </button>
                  <button
                    type="button"
                    data-testid="apply-mode-existing"
                    onClick={() => setApplyMode('existing')}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                      applyMode === 'existing'
                        ? 'bg-[#FFFDF7] text-[#191A16] shadow-sm'
                        : 'text-[#615F52]'
                    }`}
                  >
                    Existing Portfolio
                  </button>
                </div>
              )}

              {applyMode === 'new' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#615F52] mb-1">
                      Portfolio Title
                    </label>
                    <input
                      required
                      value={applyTitle}
                      onChange={(e) => setApplyTitle(e.target.value)}
                      placeholder="My Portfolio"
                      aria-label="New portfolio title"
                      className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#615F52] mb-1">
                      Public Portfolio Slug
                    </label>
                    <input
                      required
                      value={applySlug}
                      onChange={(e) => setApplySlug(e.target.value)}
                      placeholder="new-portfolio-slug"
                      aria-label="New portfolio slug"
                      className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16] font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#615F52] mb-1">
                      Target Portfolio
                    </label>
                    <select
                      required
                      value={existingPortfolioId}
                      onChange={(e) => setExistingPortfolioId(e.target.value)}
                      aria-label="Select existing portfolio"
                      className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
                    >
                      <option value="">Choose an existing portfolio...</option>
                      {userPortfolios.map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.title} (/{p.slug})
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-start gap-2 p-3 rounded-xl border border-amber-300 bg-amber-50/70 text-[11px] text-[#3D3C34] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmOverwrite}
                      onChange={(e) => setConfirmOverwrite(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      Confirm replacing this portfolio&apos;s current pages and theme with a fresh copy of{' '}
                      <strong>{applyTarget.title}</strong> (a safety snapshot will be saved in Version History).
                    </span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={applying}
                data-testid="confirm-apply-template-btn"
                className="w-full py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] disabled:opacity-60 text-[#191A16] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {applying
                    ? 'Applying Template...'
                    : applyMode === 'existing'
                      ? 'Apply to Selected Portfolio'
                      : 'Create Independent Portfolio'}
                </span>
              </button>
            </form>
          </div>
        )}

        {/* Contribute Modal */}
        {contributeOpen && (
          <div className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={handleContribute}
              className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex justify-between items-center border-b border-[#E7E0D0] pb-2">
                <h2 className="font-editorial text-2xl text-[#191A16]">Contribute Reusable Design</h2>
                <button
                  type="button"
                  onClick={() => setContributeOpen(false)}
                  className="text-xs text-[#4D4F40]"
                >
                  Close
                </button>
              </div>
              <select
                required
                value={sourcePortfolioId}
                onChange={(e) => setSourcePortfolioId(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              >
                <option value="">Source portfolio...</option>
                {userPortfolios.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Design Title"
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              />
              <textarea
                required
                minLength={10}
                rows={3}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Design overview..."
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              />
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as any)}
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              >
                <option value="free">Free (Public)</option>
                <option value="paid">Paid (70% Creator Share / 30% Pagecraft)</option>
                <option value="private">Private (Your Account Only)</option>
              </select>
              {visibility === 'paid' && (
                <input
                  type="number"
                  min={49}
                  value={priceInr}
                  onChange={(e) => setPriceInr(Number(e.target.value))}
                  placeholder="Price in INR"
                  className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
                />
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
              >
                Publish Design
              </button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
};
