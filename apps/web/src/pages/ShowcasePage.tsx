import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ExternalLink,
  Eye,
  Heart,
  MessageSquare,
  Monitor,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  Star,
  Tablet,
  X,
} from 'lucide-react';
import type { BreakpointKey } from '@pagecraft/types';
import { DynamicPortfolioRenderer } from '@pagecraft/components';
import { ResumeRenderer } from '../components/ResumeRenderer';
import { BREAKPOINT_CONFIG } from '@pagecraft/theme-engine';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

export const ShowcasePage: React.FC = () => {
  const { user, activeWorkspaceId } = useAuthStore();
  const { notify } = useToast();

  const [entryTypeFilter, setEntryTypeFilter] = useState<'all' | 'portfolio' | 'resume'>('all');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewBp, setPreviewBp] = useState<BreakpointKey>('desktop');
  const [previewPageId, setPreviewPageId] = useState<string | undefined>(undefined);
  const [commentText, setCommentText] = useState('');

  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitPortfolioId, setSubmitPortfolioId] = useState('');
  const [submitSummary, setSubmitSummary] = useState('');
  const [submitCategory, setSubmitCategory] = useState('software-engineer');

  const [resumeSubmitOpen, setResumeSubmitOpen] = useState(false);
  const [submitResumeId, setSubmitResumeId] = useState('');
  const [resumeTitle, setResumeTitle] = useState('');
  const [resumeSummary, setResumeSummary] = useState('');
  const [resumeCategory, setResumeCategory] = useState('software-engineer');
  const [hideEmail, setHideEmail] = useState(true);
  const [hidePhone, setHidePhone] = useState(true);
  const [hideLocation, setHideLocation] = useState(false);
  const [hideWebsite, setHideWebsite] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const entriesQuery = useQuery({
    queryKey: ['showcase', entryTypeFilter, category, search, sort, featuredOnly],
    queryFn: () => {
      const params = new URLSearchParams({
        type: entryTypeFilter,
        category,
        search,
        sort,
      });
      if (featuredOnly) params.set('featured', 'true');
      return apiRequest<any[]>(`/showcase?${params.toString()}`, { skipAuthRetry: true });
    },
  });

  const detailQuery = useQuery({
    queryKey: ['showcase-detail', selectedId],
    queryFn: () =>
      apiRequest<{ entry: any; comments: any[]; snapshot?: any; resumeSnapshot?: any }>(`/showcase/${selectedId}`, {
        skipAuthRetry: true,
      }),
    enabled: Boolean(selectedId),
  });

  const myPortfoliosQuery = useQuery({
    queryKey: ['my-portfolios-showcase', activeWorkspaceId],
    queryFn: () => apiRequest<any[]>('/portfolios'),
    enabled: Boolean(user && submitOpen),
  });

  const myResumesQuery = useQuery({
    queryKey: ['my-resumes-showcase'],
    queryFn: () => apiRequest<any[]>('/resumes'),
    enabled: Boolean(user && resumeSubmitOpen),
  });

  const handleLike = async (entryId: string) => {
    try {
      await apiRequest(`/showcase/${entryId}/like`, { method: 'POST' });
      await entriesQuery.refetch();
      if (selectedId === entryId) await detailQuery.refetch();
    } catch (err: any) {
      notify('error', 'Action requires sign-in', err?.message);
    }
  };

  const handleRate = async (entryId: string, rating: number) => {
    try {
      await apiRequest(`/showcase/${entryId}/rate`, { method: 'POST', body: { rating } });
      notify('success', 'Rating submitted', `Rated ${rating} stars.`);
      await entriesQuery.refetch();
      if (selectedId === entryId) await detailQuery.refetch();
    } catch (err: any) {
      notify('error', 'Rating failed', err?.message);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !commentText.trim()) return;
    try {
      await apiRequest(`/showcase/${selectedId}/comments`, {
        method: 'POST',
        body: { body: commentText.trim() },
      });
      setCommentText('');
      await detailQuery.refetch();
      await entriesQuery.refetch();
    } catch (err: any) {
      notify('error', 'Comment failed', err?.message);
    }
  };

  const handleSubmitPortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/showcase/submit', {
        method: 'POST',
        body: {
          portfolioId: submitPortfolioId,
          summary: submitSummary,
          category: submitCategory,
          tags: [],
        },
      });
      notify('success', 'Published to Showcase!');
      setSubmitOpen(false);
      setSubmitSummary('');
      await entriesQuery.refetch();
    } catch (err: any) {
      notify('error', 'Submission failed', err?.message);
    }
  };

  const handleSubmitResume = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/showcase/resumes', {
        method: 'POST',
        body: {
          resumeId: submitResumeId,
          title: resumeTitle,
          summary: resumeSummary,
          category: resumeCategory,
          tags: [],
          consentConfirmed,
          redaction: { hideEmail, hidePhone, hideLocation, hideWebsite },
        },
      });
      notify('success', 'Resume published to Showcase (Redacted)');
      setResumeSubmitOpen(false);
      setConsentConfirmed(false);
      setResumeSummary('');
      await entriesQuery.refetch();
    } catch (err: any) {
      notify('error', 'Resume Showcase submission failed', err?.message);
    }
  };

  const handleWithdrawResume = async (entryId: string) => {
    try {
      await apiRequest(`/showcase/resumes/${entryId}`, { method: 'DELETE' });
      notify('success', 'Withdrawn from Showcase', 'Resume returned to private-only status.');
      if (selectedId === entryId) setSelectedId(null);
      await entriesQuery.refetch();
    } catch (err: any) {
      notify('error', 'Withdraw failed', err?.message);
    }
  };

  const entries = entriesQuery.data || [];

  return (
    <AppShell>
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16]">
              Community Showcase
            </h1>
            <p className="text-xs text-[#4D4F40] mt-1">
              Discover live published portfolios alongside opt-in, contact-redacted public Resumes. Personal Resumes stay private unless explicitly submitted.
            </p>
          </div>
          {user && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setResumeSubmitOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#777B52] text-[#777B52] hover:bg-[#777B52] hover:text-[#FFF8E8] text-xs font-semibold shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" /> Submit Redacted Resume
              </button>
              <button
                type="button"
                data-testid="showcase-submit-open"
                onClick={() => setSubmitOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm shrink-0"
              >
                <Plus className="w-4 h-4" /> Submit Published Site
              </button>
            </div>
          )}
        </div>

        {/* Showcase Type Tabs */}
        <div className="flex items-center gap-2 border-b border-[#E7E0D0] pb-2.5">
          {[
            { id: 'all', label: 'All Showcase' },
            { id: 'portfolio', label: 'Portfolio Showcase' },
            { id: 'resume', label: 'Resume Showcase' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setEntryTypeFilter(t.id as any)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                entryTypeFilter === t.id ? 'bg-[#777B52] text-[#FFF8E8]' : 'text-[#4D4F40] hover:bg-[#F5EFE0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-3.5 h-3.5 text-[#8E8B7A] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search published showcase..."
              aria-label="Search showcase"
              className="w-full rounded-full border border-[#E7E0D0] bg-[#FFFDF7] pl-9 pr-4 py-2 text-xs text-[#191A16] focus:border-[#777B52] focus:outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Showcase category"
            className="rounded-full border border-[#E7E0D0] bg-[#FFFDF7] px-4 py-2 text-xs text-[#191A16]"
          >
            <option value="all">All Categories</option>
            <option value="software-engineer">Software Engineer</option>
            <option value="designer">Designer</option>
            <option value="product-manager">Product Manager</option>
            <option value="student">Student</option>
            <option value="other">Other</option>
          </select>
          <button
            type="button"
            data-testid="showcase-featured-toggle"
            onClick={() => setFeaturedOnly((v) => !v)}
            className={`px-4 py-2 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              featuredOnly
                ? 'border-[#191A16] bg-[#191A16] text-[#F4D76B]'
                : 'border-[#E7E0D0] bg-[#FFFDF7] text-[#4D4F40] hover:border-[#777B52]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Featured Only
          </button>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort showcase"
            className="rounded-full border border-[#E7E0D0] bg-[#FFFDF7] px-4 py-2 text-xs text-[#191A16]"
          >
            <option value="featured">Featured First</option>
            <option value="popular">Most Liked</option>
            <option value="rated">Highest Rated</option>
            <option value="recent">Newest</option>
          </select>
        </div>

        {/* Grid or Empty State */}
        {entries.length === 0 ? (
          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-12 text-center space-y-3">
            <p className="text-sm font-semibold text-[#191A16]">
              {entryTypeFilter === 'resume'
                ? 'No opted-in public resumes match this filter yet.'
                : 'No published portfolios match this filter yet.'}
            </p>
            <p className="text-xs text-[#4D4F40] max-w-md mx-auto">
              {entryTypeFilter === 'resume'
                ? 'Private resumes stay completely hidden unless you explicitly submit a redacted snapshot with consent.'
                : 'Publish any portfolio from your workspace and submit it here to showcase live community work.'}
            </p>
            {user && (
              <button
                type="button"
                onClick={() => (entryTypeFilter === 'resume' ? setResumeSubmitOpen(true) : setSubmitOpen(true))}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />{' '}
                {entryTypeFilter === 'resume' ? 'Submit Redacted Resume' : 'Submit Published Site'}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="showcase-grid">
            {entries.map((entry) => (
              <article
                key={entry._id}
                data-testid={`showcase-card-${entry.slug}`}
                className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] overflow-hidden flex flex-col justify-between hover:border-[#777B52] hover:shadow-editorial transition-all"
              >
                <div>
                  {entry.thumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(entry._id);
                        setPreviewBp('desktop');
                        setPreviewPageId(undefined);
                      }}
                      className="w-full aspect-[16/9] overflow-hidden relative block bg-[#191A16] group"
                    >
                      <img
                        src={entry.thumbnailUrl}
                        alt={entry.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#191A16]/75 via-transparent to-transparent" />
                      <div className="absolute top-3 left-3 flex gap-1.5">
                        {entry.isCuratedExample && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF8E8] text-[#191A16]">
                            Curated Example
                          </span>
                        )}
                        {entry.isFeatured && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F4D76B] text-[#191A16]">
                            Featured
                          </span>
                        )}
                      </div>
                    </button>
                  )}

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#F5EFE0] border border-[#E7E0D0] text-[#777B52]">
                        {entry.category}
                      </span>
                      <span className="text-xs font-semibold text-[#191A16] flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-[#F4D76B] text-[#777B52]" />{' '}
                        {entry.averageRating || 0} ({entry.ratingsCount || 0})
                      </span>
                    </div>
                    <h3 className="font-bold text-[#191A16]">{entry.title}</h3>
                    <p className="text-xs text-[#4D4F40] line-clamp-3">{entry.summary}</p>
                    <p className="text-[11px] text-[#777B52] font-medium">
                      {entry.isCuratedExample ? 'Curated by Pagecraft Official' : `By ${entry.authorName}`}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#E7E0D0] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleLike(entry._id)}
                      className="flex items-center gap-1 text-[#4D4F40] hover:text-rose-600"
                    >
                      <Heart className="w-3.5 h-3.5" /> {entry.likesCount || 0}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(entry._id);
                        setPreviewBp('desktop');
                        setPreviewPageId(undefined);
                      }}
                      className="flex items-center gap-1 text-[#4D4F40] hover:text-[#191A16]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> {entry.commentsCount || 0}
                    </button>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      data-testid={`showcase-preview-btn-${entry.slug}`}
                      onClick={() => {
                        setSelectedId(entry._id);
                        setPreviewBp('desktop');
                        setPreviewPageId(undefined);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#191A16] hover:text-[#777B52]"
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </button>
                    {entry.entryType === 'resume' ? (
                      user && String(entry.authorId) === String(user.id) && (
                        <button
                          type="button"
                          onClick={() => void handleWithdrawResume(entry._id)}
                          className="font-semibold text-rose-700 hover:underline"
                        >
                          Withdraw
                        </button>
                      )
                    ) : (
                      <Link
                        to={`/p/${entry.slug}`}
                        className="inline-flex items-center gap-1 font-semibold text-[#777B52] hover:underline"
                      >
                        <span>Open Live</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Live Showcase Preview, Rating & Comments Modal */}
        {selectedId && detailQuery.data && (
          <div
            className="fixed inset-0 z-50 bg-[#191A16]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
            data-testid="showcase-preview-modal"
          >
            <div className="w-full max-w-6xl h-[90vh] rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] shadow-2xl overflow-hidden flex flex-col lg:flex-row">
              {/* Live Rendered Published Snapshot */}
              <div className="flex-1 flex flex-col min-w-0 border-b lg:border-b-0 lg:border-r border-[#E7E0D0]">
                <div className="px-4 py-3 border-b border-[#E7E0D0] bg-[#FFF8E8] flex flex-wrap items-center justify-between gap-2">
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
                          onClick={() => setPreviewBp(bp.key)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1 ${
                            previewBp === bp.key ? 'bg-[#191A16] text-[#FFF8E8]' : 'text-[#615F52]'
                          }`}
                        >
                          <Icon className="w-3 h-3" /> {bp.label}
                        </button>
                      );
                    })}
                  </div>
                  <Link
                    to={`/p/${detailQuery.data.entry.slug}`}
                    className="px-3.5 py-1.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Open Published Site</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div className="flex-1 overflow-y-auto bg-[#EAE2CE] p-4 flex justify-center">
                  {detailQuery.data.resumeSnapshot ? (
                    <div className="w-full max-w-3xl h-fit">
                      <ResumeRenderer
                        templateId={detailQuery.data.resumeSnapshot.templateId}
                        style={detailQuery.data.resumeSnapshot.style}
                        sectionOrder={detailQuery.data.resumeSnapshot.sectionOrder}
                        content={detailQuery.data.resumeSnapshot.content}
                      />
                    </div>
                  ) : detailQuery.data.snapshot ? (
                    <div
                      className="w-full rounded-2xl border border-[#D8CBB1] shadow-editorial-lg overflow-hidden h-fit"
                      style={{
                        maxWidth: BREAKPOINT_CONFIG[previewBp].previewWidthPx
                          ? `${BREAKPOINT_CONFIG[previewBp].previewWidthPx}px`
                          : '1040px',
                      }}
                    >
                      <DynamicPortfolioRenderer
                        portfolio={detailQuery.data.snapshot}
                        activePageId={previewPageId}
                        breakpoint={previewBp}
                        onNavigatePage={(id) => setPreviewPageId(id)}
                      />
                    </div>
                  ) : (
                    <div className="p-10 text-xs text-[#615F52]">Snapshot preview unavailable.</div>
                  )}
                </div>
              </div>

              {/* Metadata, Rating & Comments Sidebar */}
              <div className="w-full lg:w-88 shrink-0 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2 border-b border-[#E7E0D0] pb-3">
                    <div>
                      <h2 className="font-editorial text-xl text-[#191A16]">
                        {detailQuery.data.entry.title}
                      </h2>
                      <p className="text-[11px] text-[#777B52] font-medium mt-0.5">
                        {detailQuery.data.entry.isCuratedExample
                          ? 'Official Pagecraft Curated Example'
                          : `By ${detailQuery.data.entry.authorName}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      className="p-1 rounded-full text-[#4D4F40] hover:text-[#191A16]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-[#4D4F40]">{detailQuery.data.entry.summary}</p>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#4D4F40]">Rate:</span>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => handleRate(selectedId, star)}
                        className="p-1 text-[#777B52] hover:scale-110 transition-transform"
                      >
                        <Star className="w-4 h-4 fill-[#F4D76B]" />
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto border-t border-[#E7E0D0] pt-3">
                    <p className="text-[11px] font-semibold text-[#615F52] uppercase">
                      Comments ({detailQuery.data.comments.length})
                    </p>
                    {detailQuery.data.comments.length === 0 ? (
                      <p className="text-xs text-[#4D4F40]">No comments yet.</p>
                    ) : (
                      detailQuery.data.comments.map((c: any) => (
                        <div
                          key={c._id}
                          className="p-3 rounded-xl bg-[#FFF8E8] border border-[#E7E0D0] text-xs"
                        >
                          <p className="font-semibold text-[#191A16]">{c.authorName}</p>
                          <p className="text-[#4D4F40] mt-0.5">{c.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {user && (
                  <form onSubmit={handleAddComment} className="flex gap-2 pt-2 border-t border-[#E7E0D0]">
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Write constructive feedback..."
                      className="flex-1 rounded-full border border-[#E7E0D0] bg-[#FFF8E8]/60 px-4 py-2 text-xs text-[#191A16]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
                    >
                      Post
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Submit Portfolio Modal */}
        {submitOpen && (
          <div className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitPortfolio}
              className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex justify-between items-center border-b border-[#E7E0D0] pb-2">
                <h2 className="font-editorial text-2xl text-[#191A16]">Submit Published Portfolio</h2>
                <button
                  type="button"
                  onClick={() => setSubmitOpen(false)}
                  className="text-xs text-[#4D4F40]"
                >
                  Close
                </button>
              </div>
              <select
                required
                value={submitPortfolioId}
                onChange={(e) => setSubmitPortfolioId(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              >
                <option value="">Select published portfolio...</option>
                {(myPortfoliosQuery.data || [])
                  .filter((p) => p.isPublished && !p.isDeleted)
                  .map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title} (/{p.slug})
                    </option>
                  ))}
              </select>
              <textarea
                required
                minLength={10}
                rows={3}
                value={submitSummary}
                onChange={(e) => setSubmitSummary(e.target.value)}
                placeholder="Describe what makes this portfolio distinct..."
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              />
              <select
                value={submitCategory}
                onChange={(e) => setSubmitCategory(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              >
                <option value="software-engineer">Software Engineer</option>
                <option value="designer">Designer</option>
                <option value="product-manager">Product Manager</option>
                <option value="student">Student</option>
                <option value="other">Other</option>
              </select>
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
              >
                Submit to Showcase
              </button>
            </form>
          </div>
        )}

        {/* Submit Resume Consent & Contact Redaction Modal */}
        {resumeSubmitOpen && (
          <div className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitResume}
              className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-2xl"
            >
              <div className="flex justify-between items-center border-b border-[#E7E0D0] pb-2">
                <h2 className="font-editorial text-2xl text-[#191A16]">Submit Resume to Showcase</h2>
                <button
                  type="button"
                  onClick={() => setResumeSubmitOpen(false)}
                  className="text-xs text-[#4D4F40]"
                >
                  Close
                </button>
              </div>
              <p className="text-[11px] text-[#4D4F40]">
                Resumes are private by default. Submitting publishes a contact-redacted copy that you can withdraw anytime.
              </p>
              <select
                required
                value={submitResumeId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSubmitResumeId(id);
                  const found = (myResumesQuery.data || []).find((r) => r.id === id);
                  if (found && !resumeTitle) setResumeTitle(found.title);
                }}
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              >
                <option value="">Select private resume...</option>
                {(myResumesQuery.data || []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} ({r.templateId})
                  </option>
                ))}
              </select>
              <input
                required
                minLength={2}
                value={resumeTitle}
                onChange={(e) => setResumeTitle(e.target.value)}
                placeholder="Public showcase title"
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              />
              <textarea
                required
                minLength={10}
                rows={2}
                value={resumeSummary}
                onChange={(e) => setResumeSummary(e.target.value)}
                placeholder="Short summary for recruiters & community..."
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              />
              <select
                value={resumeCategory}
                onChange={(e) => setResumeCategory(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]"
              >
                <option value="software-engineer">Software Engineer</option>
                <option value="designer">Designer</option>
                <option value="product-manager">Product Manager</option>
                <option value="student">Student</option>
                <option value="other">Other</option>
              </select>
              <div className="rounded-2xl border border-[#E7E0D0] bg-[#FAF7EE] p-3 space-y-1.5 text-xs">
                <div className="font-semibold text-[#191A16]">Privacy & Contact Redaction</div>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={hideEmail} onChange={(e) => setHideEmail(e.target.checked)} />
                  Redact Email Address
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={hidePhone} onChange={(e) => setHidePhone(e.target.checked)} />
                  Redact Phone Number
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={hideLocation} onChange={(e) => setHideLocation(e.target.checked)} />
                  Redact City / Location
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={hideWebsite} onChange={(e) => setHideWebsite(e.target.checked)} />
                  Redact Personal Website
                </label>
              </div>
              <label className="flex items-start gap-2 text-[11px] text-[#191A16]">
                <input
                  type="checkbox"
                  required
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I explicitly consent to making this redacted resume preview visible on the public Pagecraft Showcase.
                </span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
              >
                Publish Redacted Resume
              </button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
};
