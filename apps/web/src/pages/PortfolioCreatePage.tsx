import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutGrid, Layers, Loader2, Palette, Sparkles } from 'lucide-react';
import { createDefaultFreeformElement } from '@pagecraft/schema';
import { normalizeSlug } from '@pagecraft/validation';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

export const PortfolioCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const { activeWorkspaceId } = useAuthStore();
  const { notify } = useToast();

  const [mode, setMode] = useState<'select' | 'freeform' | 'ai'>('select');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [creating, setCreating] = useState(false);

  // AI Draft Generation State
  const [aiPrompt, setAiPrompt] = useState(
    'I am a full-stack engineer. Create a clean Light Editorial portfolio with Hero, Projects, Experience, Skills, and Contact.'
  );
  const [useProfile, setUseProfile] = useState(true);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiDraft, setAiDraft] = useState<any>(null);

  const createPortfolioWithMode = async (editorMode: 'blocks' | 'hybrid' | 'freeform', customBlocks?: any[]) => {
    if (!activeWorkspaceId) {
      notify('error', 'No workspace selected', 'Wait for workspace initialization or select one.');
      return;
    }
    setCreating(true);
    try {
      const cleanTitle = title.trim() || (editorMode === 'freeform' ? 'Freeform Creative Portfolio' : 'My Portfolio');
      const cleanSlug =
        normalizeSlug(slug) ||
        `${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28)}-${Date.now().toString(36).slice(-4)}`;

      const created = await apiRequest<any>('/portfolios', {
        method: 'POST',
        body: {
          workspaceId: activeWorkspaceId,
          title: cleanTitle,
          slug: cleanSlug,
        },
      });
      const portfolioId = created._id || created.id;

      await apiRequest(`/portfolios/${portfolioId}`, {
        method: 'PATCH',
        body: { editorMode },
      });

      const homePageId = created.pages?.[0]?.id || 'page-home';
      if (editorMode === 'freeform') {
        const starterElements = [
          createDefaultFreeformElement('badge', `ff-${Date.now()}-1`, 0),
          createDefaultFreeformElement('heading', `ff-${Date.now()}-2`, 1),
          createDefaultFreeformElement('paragraph', `ff-${Date.now()}-3`, 2),
          createDefaultFreeformElement('grid', `ff-${Date.now()}-4`, 3),
        ];
        await apiRequest(`/portfolios/${portfolioId}/pages/${homePageId}`, {
          method: 'PATCH',
          body: { editorMode: 'freeform', freeformElements: starterElements },
        });
      } else if (Array.isArray(customBlocks) && customBlocks.length > 0) {
        // Append AI-generated blocks onto the draft page cleanly (never auto-published)
        for (let i = 0; i < customBlocks.length; i++) {
          const b = customBlocks[i];
          if (!b?.type || !b?.content) continue;
          await apiRequest(`/portfolios/${portfolioId}/pages/${homePageId}/blocks`, {
            method: 'POST',
            body: { type: b.type, content: b.content },
          }).catch(() => {});
        }
      }

      notify('success', 'Draft portfolio created', 'Opening visual studio...');
      navigate(`/editor/${portfolioId}`);
    } catch (err: any) {
      notify('error', 'Could not create portfolio', err?.message);
    } finally {
      setCreating(false);
    }
  };

  const handleGenerateAiDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingAi(true);
    try {
      const draft = await apiRequest('/ai/portfolios/generate-draft', {
        method: 'POST',
        body: { prompt: aiPrompt.trim(), useProfile, preferredMode: 'hybrid' },
      });
      setAiDraft(draft);
      if (draft?.title && !title) setTitle(draft.title);
      notify('success', 'AI draft structure generated', 'Review blocks below before creating your editable draft.');
    } catch (err: any) {
      notify('error', 'AI generation failed', err?.message);
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4D76B]/50 text-[#191A16] text-[11px] font-semibold">
            3 Portfolio Creation Paths
          </span>
          <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] mt-2">
            Choose how you want to create your Portfolio
          </h1>
          <p className="text-xs text-[#4D4F40] mt-1">
            All three methods save into the exact same canonical Pagecraft Portfolio Document—switch between templates, blocks, and freeform canvas elements anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Option A: Template & Block Builder */}
          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#F5EFE0] flex items-center justify-center text-[#777B52]">
                <Palette className="w-5 h-5" />
              </div>
              <h2 className="font-editorial text-2xl text-[#191A16]">A. Template & Block Builder</h2>
              <p className="text-xs text-[#4D4F40]">
                Pick from 15 curated visual portfolio templates or structured 14-block sections with granular 3-level editing.
              </p>
            </div>
            <div className="space-y-2">
              <Link
                to="/designs"
                className="block w-full text-center px-4 py-2.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
              >
                Browse 15 Templates
              </Link>
              <button
                type="button"
                disabled={creating}
                onClick={() => void createPortfolioWithMode('blocks')}
                className="w-full px-4 py-2 rounded-full border border-[#E7E0D0] text-xs font-semibold text-[#191A16]"
              >
                Start Starter Block Portfolio
              </button>
            </div>
          </div>

          {/* Option B: Hybrid Freeform Canvas Builder */}
          <div
            className={`rounded-3xl border p-6 flex flex-col justify-between space-y-4 ${
              mode === 'freeform' ? 'border-[#777B52] bg-[#FAF7EE]' : 'border-[#E7E0D0] bg-[#FFFDF7]'
            }`}
          >
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#F4D76B]/40 flex items-center justify-center text-[#191A16]">
                <LayoutGrid className="w-5 h-5" />
              </div>
              <h2 className="font-editorial text-2xl text-[#191A16]">B. Hybrid Freeform Builder</h2>
              <p className="text-xs text-[#4D4F40]">
                Design freely with 20 typed elements (Grid, Flex, Containers, Cards, Video, Custom Sections) and your My Components library.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMode('freeform')}
              className="w-full px-4 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
            >
              Launch Freeform Canvas
            </button>
          </div>

          {/* Option C: AI-Assisted Portfolio Creation */}
          <div
            className={`rounded-3xl border p-6 flex flex-col justify-between space-y-4 ${
              mode === 'ai' ? 'border-[#777B52] bg-[#FAF7EE]' : 'border-[#E7E0D0] bg-[#FFFDF7]'
            }`}
          >
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#191A16] flex items-center justify-center text-[#F4D76B]">
                <Sparkles className="w-5 h-5" />
              </div>
              <h2 className="font-editorial text-2xl text-[#191A16]">C. AI-Assisted Creation</h2>
              <p className="text-xs text-[#4D4F40]">
                Describe your goal—AI reads your verified Professional Profile, generates an editable draft preview, and waits for your approval.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMode('ai')}
              className="w-full px-4 py-2.5 rounded-full bg-[#191A16] text-[#F4D76B] text-xs font-semibold"
            >
              Generate with AI
            </button>
          </div>
        </div>

        {/* Expanded Freeform Setup */}
        {mode === 'freeform' && (
          <div className="rounded-3xl border border-[#777B52] bg-[#FFFDF7] p-6 space-y-4">
            <h3 className="font-editorial text-xl text-[#191A16]">Configure Hybrid Freeform Portfolio</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Portfolio Title (e.g. Aarav Studio)"
                className="rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm"
              />
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="URL slug (optional auto-generated)"
                className="rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={creating}
              onClick={() => void createPortfolioWithMode('freeform')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
              <span>Create & Open Freeform Studio</span>
            </button>
          </div>
        )}

        {/* Expanded AI Draft Generator */}
        {mode === 'ai' && (
          <div className="rounded-3xl border border-[#191A16] bg-[#FFFDF7] p-6 space-y-4">
            <h3 className="font-editorial text-xl text-[#191A16]">Describe Your Target Portfolio</h3>
            <form onSubmit={handleGenerateAiDraft} className="space-y-3">
              <textarea
                rows={3}
                required
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 p-3 text-sm"
              />
              <label className="flex items-center gap-2 text-xs text-[#4D4F40]">
                <input type="checkbox" checked={useProfile} onChange={(e) => setUseProfile(e.target.checked)} />
                <span>Ground content strictly in my saved Professional Profile (zero fabricated facts)</span>
              </label>
              <button
                type="submit"
                disabled={generatingAi}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#191A16] text-[#F4D76B] text-xs font-semibold"
              >
                {generatingAi ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>Generate Editable Draft Preview</span>
              </button>
            </form>

            {aiDraft && (
              <div className="rounded-2xl border border-[#E7E0D0] bg-[#FAF7EE] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#191A16]">{aiDraft.title}</div>
                    <div className="text-xs text-[#6B6D5E]">{aiDraft.headline} · Style: {aiDraft.themePreset}</div>
                  </div>
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void createPortfolioWithMode('hybrid', aiDraft.blocks)}
                    className="px-4 py-2 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
                  >
                    {creating ? 'Creating...' : 'Confirm & Save Draft (Unpublished)'}
                  </button>
                </div>
                <div className="text-xs text-[#4D4F40]">
                  Generated {aiDraft.blocks?.length || 0} canonical block(s): {(aiDraft.blocks || []).map((b: any) => b.type).join(', ')}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
};
