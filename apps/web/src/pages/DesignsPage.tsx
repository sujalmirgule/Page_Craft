import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Palette, Plus, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';
import { normalizeSlug } from '@pagecraft/validation';

export const DesignsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, activeWorkspaceId } = useAuthStore();
  const { notify } = useToast();
  const [tab, setTab] = useState<'marketplace' | 'mine'>('marketplace');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [contributeOpen, setContributeOpen] = useState(false);

  const [sourcePortfolioId, setSourcePortfolioId] = useState('');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [visibility, setVisibility] = useState<'free' | 'paid' | 'private'>('free');
  const [priceInr, setPriceInr] = useState(299);
  const [applyTarget, setApplyTarget] = useState<any | null>(null);
  const [applySlug, setApplySlug] = useState('');

  const galleryQuery = useQuery({
    queryKey: ['designs', visibilityFilter],
    queryFn: () =>
      apiRequest<any[]>(
        `/designs${visibilityFilter !== 'all' ? `?visibility=${visibilityFilter}` : ''}`,
        { skipAuthRetry: true }
      ),
  });

  const mineQuery = useQuery({
    queryKey: ['designs-mine', user?.id],
    queryFn: () => apiRequest<{ contributed: any[]; purchases: any[] }>('/designs/mine'),
    enabled: Boolean(user && tab === 'mine'),
  });

  const portfoliosQuery = useQuery({
    queryKey: ['portfolios-for-contrib', activeWorkspaceId],
    queryFn: () => apiRequest<any[]>('/portfolios'),
    enabled: Boolean(user && contributeOpen),
  });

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
    if (!applyTarget || !activeWorkspaceId) return;
    try {
      const created = await apiRequest<any>(`/designs/${applyTarget._id}/apply`, {
        method: 'POST',
        body: {
          workspaceId: activeWorkspaceId,
          slug: normalizeSlug(applySlug),
          title: applyTarget.title,
        },
      });
      notify('success', 'Design cloned to your workspace!');
      setApplyTarget(null);
      navigate(`/editor/${created._id}`);
    } catch (err: any) {
      if (err?.code === 'PURCHASE_REQUIRED') {
        try {
          await apiRequest(`/designs/${applyTarget._id}/purchase-order`, { method: 'POST' });
        } catch (payErr: any) {
          notify('error', 'Paid design checkout required', payErr?.message);
        }
      } else {
        notify('error', 'Could not apply design', err?.message);
      }
    }
  };

  const designs = galleryQuery.data || [];

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] flex items-center gap-2.5">
              <Palette className="w-6 h-6 text-[#777B52]" /> Reusable Designs
            </h1>
            <p className="text-xs text-[#4D4F40] mt-1">
              Pagecraft-native Free, Paid (70% creator / 30% Pagecraft), and Private design templates. Applying creates an independent portfolio copy.
            </p>
          </div>
          {user && (
            <button
              type="button"
              onClick={() => setContributeOpen(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Contribute Design
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E0D0] pb-2.5">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('marketplace')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold ${tab === 'marketplace' ? 'bg-[#777B52] text-[#FFF8E8]' : 'text-[#4D4F40] hover:bg-[#F5EFE0]'}`}
            >
              Public Marketplace
            </button>
            {user && (
              <button
                type="button"
                onClick={() => setTab('mine')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold ${tab === 'mine' ? 'bg-[#777B52] text-[#FFF8E8]' : 'text-[#4D4F40] hover:bg-[#F5EFE0]'}`}
              >
                My Contributed & Purchased
              </button>
            )}
          </div>
          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value)}
            className="rounded-full border border-[#E7E0D0] bg-[#FFFDF7] px-3.5 py-1.5 text-xs text-[#191A16]"
          >
            <option value="all">All Pricing</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
        </div>

        {tab === 'marketplace' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {designs.length === 0 ? (
              <div className="col-span-full rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-12 text-center text-xs text-[#4D4F40]">
                No Reusable Designs contributed yet. Be the first creator to publish a design!
              </div>
            ) : (
              designs.map((d) => (
                <div key={d._id} className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 flex flex-col justify-between gap-4 hover:border-[#777B52] transition-all">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${d.visibility === 'paid' ? 'bg-[#F4D76B] text-[#191A16]' : 'bg-[#777B52] text-[#FFF8E8]'}`}>
                        {d.visibility === 'paid' ? `₹${d.priceInr}` : d.visibility}
                      </span>
                      <span className="text-[11px] text-[#4D4F40]">{d.useCount || 0} clones</span>
                    </div>
                    <h3 className="font-bold text-[#191A16]">{d.title}</h3>
                    <p className="text-xs text-[#4D4F40]">{d.description}</p>
                    <p className="text-[11px] text-[#777B52] font-medium">Creator: {d.authorName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) return navigate('/login');
                      setApplyTarget(d);
                      setApplySlug(`${normalizeSlug(d.title)}-site`);
                    }}
                    className="w-full py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{d.visibility === 'paid' ? `Unlock & Use (₹${d.priceInr})` : 'Use Design'}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'mine' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(mineQuery.data?.contributed || []).map((d: any) => (
              <div key={d._id} className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="font-bold text-[#191A16]">{d.title}</span>
                  <span className="uppercase text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F5EFE0] text-[#777B52]">{d.visibility}</span>
                </div>
                <p className="text-[#4D4F40]">{d.description}</p>
                <button
                  type="button"
                  onClick={() => {
                    setApplyTarget(d);
                    setApplySlug(`${normalizeSlug(d.title)}-copy`);
                  }}
                  className="px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] font-semibold"
                >
                  Apply to New Portfolio
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Contribute Modal */}
        {contributeOpen && (
          <div className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleContribute} className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-2xl">
              <div className="flex justify-between items-center border-b border-[#E7E0D0] pb-2">
                <h2 className="font-editorial text-2xl text-[#191A16]">Contribute Reusable Design</h2>
                <button type="button" onClick={() => setContributeOpen(false)} className="text-xs text-[#4D4F40]">Close</button>
              </div>
              <select required value={sourcePortfolioId} onChange={(e) => setSourcePortfolioId(e.target.value)} className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]">
                <option value="">Source portfolio...</option>
                {(portfoliosQuery.data || []).map((p) => (
                  <option key={p._id} value={p._id}>{p.title}</option>
                ))}
              </select>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Design Title" className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]" />
              <textarea required minLength={10} rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Design overview..." className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]" />
              <select value={visibility} onChange={(e) => setVisibility(e.target.value as any)} className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]">
                <option value="free">Free (Public)</option>
                <option value="paid">Paid (70% Creator Share / 30% Pagecraft)</option>
                <option value="private">Private (Your Account Only)</option>
              </select>
              {visibility === 'paid' && (
                <input type="number" min={49} value={priceInr} onChange={(e) => setPriceInr(Number(e.target.value))} placeholder="Price in INR" className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16]" />
              )}
              <button type="submit" className="w-full py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold">Publish Design</button>
            </form>
          </div>
        )}

        {/* Apply Design Modal */}
        {applyTarget && (
          <div className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4">
            <form onSubmit={handleApplyDesign} className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4 shadow-2xl">
              <div className="flex justify-between items-center border-b border-[#E7E0D0] pb-2">
                <h2 className="font-editorial text-2xl text-[#191A16]">Clone "{applyTarget.title}"</h2>
                <button type="button" onClick={() => setApplyTarget(null)} className="text-xs text-[#4D4F40]">Close</button>
              </div>
              <input required value={applySlug} onChange={(e) => setApplySlug(e.target.value)} placeholder="new-portfolio-slug" className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs text-[#191A16] font-mono" />
              <button type="submit" className="w-full py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold">
                Create Independent Portfolio
              </button>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
};
