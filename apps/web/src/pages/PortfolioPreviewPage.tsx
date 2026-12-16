import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Loader2, Monitor, Smartphone, Tablet } from 'lucide-react';
import type { BreakpointKey, PortfolioDocument } from '@pagecraft/types';
import { DynamicPortfolioRenderer } from '@pagecraft/components';
import { BREAKPOINT_CONFIG } from '@pagecraft/theme-engine';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';

export const PortfolioPreviewPage: React.FC = () => {
  const { portfolioId } = useParams<{ portfolioId: string }>();
  const [bp, setBp] = useState<BreakpointKey>('desktop');
  const [activePageId, setActivePageId] = useState<string | undefined>(undefined);

  const query = useQuery({
    queryKey: ['portfolio-preview', portfolioId],
    queryFn: () => apiRequest<PortfolioDocument>(`/portfolios/${portfolioId}`),
    enabled: Boolean(portfolioId),
  });

  const portfolio = query.data;
  const maxWidth =
    bp === 'mobile' ? `${BREAKPOINT_CONFIG.mobile.previewWidthPx}px` : bp === 'tablet' ? `${BREAKPOINT_CONFIG.tablet.previewWidthPx}px` : '100%';

  return (
    <AppShell pageTitle={portfolio ? `Preview: ${portfolio.title}` : 'Portfolio Preview'}>
      <div className="flex flex-col flex-1 min-h-0">
        <div className="border-b border-[#E7E0D0] bg-[#FFFDF7] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to={`/editor/${portfolioId}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-xs font-semibold text-[#191A16] hover:border-[#777B52]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Editor
            </Link>
            {portfolio && (
              <span className="text-xs font-semibold text-[#4D4F40] truncate max-w-[240px]">
                {portfolio.title} ({portfolio.isPublished ? 'Published' : 'Draft Preview'})
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] p-1">
            {(
              [
                { id: 'desktop', icon: Monitor, label: 'Desktop' },
                { id: 'tablet', icon: Tablet, label: 'Tablet' },
                { id: 'mobile', icon: Smartphone, label: 'Mobile' },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setBp(item.id)}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${
                    bp === item.id ? 'bg-[#191A16] text-[#FFF8E8]' : 'text-[#4D4F40]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </button>
              );
            })}
          </div>

          {portfolio?.isPublished && (
            <Link
              to={`/p/${portfolio.slug}`}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
            >
              <span>Open Public Site</span> <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        <div className="flex-1 overflow-auto bg-[#EAE2CE] p-4 sm:p-6 flex justify-center">
          {query.isLoading ? (
            <div className="py-20 flex items-center gap-2 text-xs text-[#4D4F40]">
              <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Rendering draft preview...
            </div>
          ) : query.isError || !portfolio ? (
            <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-10 text-center space-y-2 max-w-md self-start mt-10">
              <h2 className="font-editorial text-2xl text-[#191A16]">Preview Unavailable</h2>
              <p className="text-xs text-[#4D4F40]">This portfolio does not exist, was moved to Trash, or you lack read access.</p>
            </div>
          ) : (
            <div
              className="w-full rounded-2xl overflow-hidden shadow-2xl border border-[#DED6C3] bg-[#FFFDF7] transition-all"
              style={{ maxWidth }}
            >
              <DynamicPortfolioRenderer
                portfolio={portfolio}
                activePageId={activePageId}
                breakpoint={bp}
                onNavigatePage={(id) => setActivePageId(id)}
              />
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
