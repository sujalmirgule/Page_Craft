import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { DynamicPortfolioRenderer } from '@pagecraft/components';
import type { PortfolioDocument } from '@pagecraft/types';
import { apiRequest } from '../lib/api';

function getOrCreateAnonId(key: string): string {
  try {
    const existing = window.localStorage.getItem(key);
    if (existing) return existing;
    const next = `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    window.localStorage.setItem(key, next);
    return next;
  } catch {
    return `id-${Date.now().toString(36)}`;
  }
}

export const PublicPortfolioPage: React.FC = () => {
  const { slug, pageSlug } = useParams<{ slug: string; pageSlug?: string }>();
  const [portfolio, setPortfolio] = useState<PortfolioDocument | null>(null);
  const [activePageId, setActivePageId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    let mounted = true;
    setLoading(true);
    apiRequest<{ portfolio: PortfolioDocument }>(`/public/portfolios/${slug}`, {
      skipAuthRetry: true,
    })
      .then((res) => {
        if (!mounted) return;
        setPortfolio(res.portfolio);
        if (pageSlug) {
          const matched = res.portfolio.pages.find((p) => p.slug === pageSlug);
          if (matched) setActivePageId(matched.id);
        }

        // Fire real visitor analytics beacon
        const visitorId = getOrCreateAnonId('pc_visitor_id');
        const sessionId = getOrCreateAnonId('pc_session_id');
        const width = typeof window !== 'undefined' ? window.innerWidth : 1200;
        const device = width < 768 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop';

        void apiRequest('/public/analytics/track', {
          method: 'POST',
          skipAuthRetry: true,
          body: {
            slug,
            pageSlug: pageSlug || '/',
            visitorId,
            sessionId,
            source: typeof document !== 'undefined' && document.referrer ? new URL(document.referrer).hostname : 'direct',
            device,
            browser: typeof navigator !== 'undefined' ? (navigator.userAgent.includes('Chrome') ? 'Chrome' : navigator.userAgent.includes('Firefox') ? 'Firefox' : 'Browser') : 'Browser',
          },
        }).catch(() => {});
      })
      .catch((err: any) => {
        if (mounted) setError(err?.message || 'Published portfolio not found');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [pageSlug, slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFF8E8] flex items-center justify-center text-[#4D4F40] text-sm font-medium">
        Loading published portfolio...
      </div>
    );
  }

  if (error || !portfolio) {
    return (
      <div className="min-h-screen bg-[#FFF8E8] flex flex-col items-center justify-center p-6 text-center space-y-2">
        <h1 className="font-editorial text-3xl text-[#191A16]">Portfolio Not Published</h1>
        <p className="text-xs text-[#4D4F40]">{error || 'This Pagecraft URL does not have an active published site.'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <DynamicPortfolioRenderer
        portfolio={portfolio}
        activePageId={activePageId}
        onNavigatePage={(nextPageId) => setActivePageId(nextPageId)}
      />
    </div>
  );
};
