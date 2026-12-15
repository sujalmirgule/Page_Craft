import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Heart, MessageSquare, Star, ExternalLink, Plus } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

export const ShowcasePage: React.FC = () => {
  const { user, activeWorkspaceId } = useAuthStore();
  const { notify } = useToast();
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitPortfolioId, setSubmitPortfolioId] = useState('');
  const [submitSummary, setSubmitSummary] = useState('');
  const [submitCategory, setSubmitCategory] = useState('software-engineer');

  const entriesQuery = useQuery({
    queryKey: ['showcase', category, search, sort],
    queryFn: () =>
      apiRequest<any[]>(
        `/showcase?category=${encodeURIComponent(category)}&search=${encodeURIComponent(search)}&sort=${encodeURIComponent(sort)}`,
        { skipAuthRetry: true }
      ),
  });

  const detailQuery = useQuery({
    queryKey: ['showcase-detail', selectedId],
    queryFn: () => apiRequest<{ entry: any; comments: any[] }>(`/showcase/${selectedId}`, { skipAuthRetry: true }),
    enabled: Boolean(selectedId),
  });

  const myPortfoliosQuery = useQuery({
    queryKey: ['my-portfolios-showcase', activeWorkspaceId],
    queryFn: () => apiRequest<any[]>('/portfolios'),
    enabled: Boolean(user && submitOpen),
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
      await entriesQuery.refetch();
    } catch (err: any) {
      notify('error', 'Submission failed', err?.message);
    }
  };

  const entries = entriesQuery.data || [];

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Portfolio Showcase</h1>
            <p className="text-xs text-slate-400 mt-1">
              Discover live published portfolios from the Pagecraft community. Separate from Reusable Designs.
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => setSubmitOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-[#0A0D10] text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Submit Published Site
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search showcase..."
            className="flex-1 min-w-[200px] rounded-xl border border-[#242D38] bg-[#11161C] px-3 py-2 text-xs text-white"
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-[#242D38] bg-[#11161C] px-3 py-2 text-xs text-slate-200">
            <option value="all">All Categories</option>
            <option value="software-engineer">Software Engineer</option>
            <option value="designer">Designer</option>
            <option value="product-manager">Product Manager</option>
            <option value="student">Student</option>
            <option value="other">Other</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-xl border border-[#242D38] bg-[#11161C] px-3 py-2 text-xs text-slate-200">
            <option value="featured">Featured</option>
            <option value="popular">Most Liked</option>
            <option value="rated">Highest Rated</option>
            <option value="recent">Newest</option>
          </select>
        </div>

        {entries.length === 0 ? (
          <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-12 text-center text-xs text-slate-400">
            No published portfolios have been submitted matching this filter yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {entries.map((entry) => (
              <div key={entry._id} className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                      {entry.category}
                    </span>
                    <span className="text-xs text-amber-300 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-amber-300" /> {entry.averageRating || 0} ({entry.ratingsCount || 0})
                    </span>
                  </div>
                  <h3 className="font-bold text-white">{entry.title}</h3>
                  <p className="text-xs text-slate-400 line-clamp-3">{entry.summary}</p>
                  <p className="text-[11px] text-slate-500">By {entry.authorName}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#1E2630] text-xs">
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => handleLike(entry._id)} className="flex items-center gap-1 text-slate-300 hover:text-rose-400">
                      <Heart className="w-3.5 h-3.5" /> {entry.likesCount || 0}
                    </button>
                    <button type="button" onClick={() => setSelectedId(entry._id)} className="flex items-center gap-1 text-slate-300 hover:text-emerald-300">
                      <MessageSquare className="w-3.5 h-3.5" /> {entry.commentsCount || 0}
                    </button>
                  </div>
                  <Link to={`/p/${entry.slug}`} className="inline-flex items-center gap-1 text-emerald-400 hover:underline">
                    <span>Visit</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Detail / Comments & Rating Modal */}
        {selectedId && detailQuery.data && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">{detailQuery.data.entry.title}</h2>
                <button type="button" onClick={() => setSelectedId(null)} className="text-xs text-slate-400">
                  Close
                </button>
              </div>
              <p className="text-xs text-slate-300">{detailQuery.data.entry.summary}</p>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">Rate this portfolio:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button key={star} type="button" onClick={() => handleRate(selectedId, star)} className="p-1 text-amber-300 hover:scale-110 transition-transform">
                    <Star className="w-4 h-4" />
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto border-t border-[#1E2630] pt-3">
                {detailQuery.data.comments.length === 0 ? (
                  <p className="text-xs text-slate-500">No comments yet.</p>
                ) : (
                  detailQuery.data.comments.map((c: any) => (
                    <div key={c._id} className="p-2.5 rounded-lg bg-[#0A0D10] text-xs">
                      <p className="font-semibold text-white">{c.authorName}</p>
                      <p className="text-slate-300 mt-0.5">{c.body}</p>
                    </div>
                  ))
                )}
              </div>

              {user && (
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write constructive feedback..."
                    className="flex-1 rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
                  />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-500 text-[#0A0D10] text-xs font-semibold">
                    Post
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Submit Portfolio Modal */}
        {submitOpen && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <form onSubmit={handleSubmitPortfolio} className="w-full max-w-md rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-4">
              <div className="flex justify-between">
                <h2 className="text-sm font-bold text-white">Submit Published Portfolio</h2>
                <button type="button" onClick={() => setSubmitOpen(false)} className="text-xs text-slate-400">Close</button>
              </div>
              <select
                required
                value={submitPortfolioId}
                onChange={(e) => setSubmitPortfolioId(e.target.value)}
                className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
              >
                <option value="">Select published portfolio...</option>
                {(myPortfoliosQuery.data || [])
                  .filter((p) => p.isPublished)
                  .map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title} (/{p.slug})
                    </option>
                  ))}
              </select>
              <select
                value={submitCategory}
                onChange={(e) => setSubmitCategory(e.target.value)}
                className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
              >
                <option value="software-engineer">Software Engineer</option>
                <option value="designer">Designer</option>
                <option value="product-manager">Product Manager</option>
                <option value="student">Student</option>
                <option value="other">Other</option>
              </select>
              <textarea
                required
                minLength={10}
                rows={3}
                value={submitSummary}
                onChange={(e) => setSubmitSummary(e.target.value)}
                placeholder="Describe your portfolio and key highlights..."
                className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-[#0A0D10] text-xs font-semibold">
                Publish to Showcase
              </button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
};
