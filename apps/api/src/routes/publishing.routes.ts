import { Router, Request, Response } from 'express';
import { requirePortfolioAccess } from '../middleware/rbac.js';
import { PublishedSite } from '../models/PublishedSite.js';
import { DomainRecord } from '../models/DomainRecord.js';
import { Analytics } from '../models/Analytics.js';
import { AnalyticsEvent } from '../models/AnalyticsEvent.js';
import { recordPortfolioSnapshot } from './versioning.routes.js';
import { Portfolio, type IPortfolioDocument } from '../models/Portfolio.js';
import { Resume } from '../models/Resume.js';
import { ResumeShare } from '../models/ResumeShare.js';
import { generateResumePdfBuffer } from '../services/resumePdf.js';
import type { PortfolioDocument } from '@pagecraft/types';

function deepClonePortfolioSnapshot(portfolio: IPortfolioDocument): PortfolioDocument {
  const raw: any = typeof portfolio.toObject === 'function' ? portfolio.toObject() : portfolio;
  return JSON.parse(
    JSON.stringify({
      id: (raw._id ?? portfolio._id).toString(),
      schemaVersion: raw.schemaVersion ?? 1,
      ownerId: raw.ownerId?.toString?.() ?? String(raw.ownerId),
      workspaceId: raw.workspaceId?.toString?.() ?? String(raw.workspaceId),
      slug: raw.slug,
      title: raw.title,
      editorMode: raw.editorMode ?? 'blocks',
      isPublished: true,
      publishedAt: new Date().toISOString(),
      ...(raw.customDomain?.verified ? { customDomain: raw.customDomain } : {}),
      settings: raw.settings ?? { allowSearchIndexing: true },
      seo: raw.seo ?? { metaTitle: '', metaDescription: '' },
      theme: raw.theme,
      navigation: raw.navigation ?? { showNavbar: true, sticky: true, links: [] },
      pages: Array.isArray(raw.pages) ? raw.pages : [],
      createdAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
  );
}

export function registerPublishingRoutes(router: Router): void {
  // POST /api/v1/portfolios/:portfolioId/publish — Publish immutable snapshot decoupled from future draft edits
  router.post(
    '/:portfolioId/publish',
    requirePortfolioAccess('portfolio:publish'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        if (!portfolio.pages || portfolio.pages.length === 0) {
          res.status(400).json({
            success: false,
            error: { code: 'EMPTY_PORTFOLIO', message: 'Cannot publish a portfolio with zero pages' },
          });
          return;
        }

        const now = new Date();
        portfolio.isPublished = true;
        portfolio.publishedAt = now;
        await portfolio.save();

        const existingPublished = await PublishedSite.findOne({ portfolioId: portfolio._id });
        const nextPublishVersion = (existingPublished?.publishVersion ?? 0) + 1;
        const snapshot = deepClonePortfolioSnapshot(portfolio);

        const activeDomain = await DomainRecord.findOne({
          portfolioId: portfolio._id,
          verified: true,
          sslActive: true,
        });

        const publishedSite = await PublishedSite.findOneAndUpdate(
          { portfolioId: portfolio._id },
          {
            $set: {
              workspaceId: portfolio.workspaceId,
              ownerId: portfolio.ownerId,
              slug: portfolio.slug,
              ...(activeDomain ? { customDomain: activeDomain.domain } : {}),
              publishVersion: nextPublishVersion,
              publishedBy: req.user!.id,
              publishedAt: now,
              snapshot,
              isActive: true,
            },
            ...(!activeDomain ? { $unset: { customDomain: 1 } } : {}),
          },
          { upsert: true, new: true }
        );

        await recordPortfolioSnapshot(portfolio, req.user!.id, `Published v${nextPublishVersion}`, 'publish');

        const publicDomain = process.env.APP_DOMAIN || 'pagecraft.app';
        res.status(200).json({
          success: true,
          data: {
            portfolio,
            publishedSite,
            publicUrl: `https://${publicDomain}/${portfolio.slug}`,
          },
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'PUBLISH_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to publish portfolio' : err.message,
          },
        });
      }
    }
  );

  // POST /api/v1/portfolios/:portfolioId/unpublish
  router.post(
    '/:portfolioId/unpublish',
    requirePortfolioAccess('portfolio:publish'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        portfolio.isPublished = false;
        await portfolio.save();
        await PublishedSite.updateOne({ portfolioId: portfolio._id }, { $set: { isActive: false } });

        res.status(200).json({
          success: true,
          data: { portfolio, isPublished: false },
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'UNPUBLISH_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to unpublish portfolio' : err.message,
          },
        });
      }
    }
  );
}

export function createPublicPortfolioRouter(): Router {
  const router = Router();

  // GET /api/v1/public/portfolios/:slug — Serve ONLY active immutable PublishedSite snapshot
  router.get('/portfolios/:slug', async (req: Request, res: Response): Promise<void> => {
    try {
      const slug = String(req.params.slug || '').toLowerCase().trim();
      const published = await PublishedSite.findOne({ slug, isActive: true });

      if (!published) {
        res.status(404).json({
          success: false,
          error: { code: 'PUBLISHED_SITE_NOT_FOUND', message: 'No active published portfolio exists for this slug' },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          portfolio: published.snapshot,
          publishVersion: published.publishVersion,
          publishedAt: published.publishedAt,
          customDomain: published.customDomain,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: {
          code: 'PUBLIC_FETCH_ERROR',
          message: process.env.NODE_ENV === 'production' ? 'Failed to load published portfolio' : err.message,
        },
      });
    }
  });

  // GET /api/v1/public/domain-lookup?host=example.com — Custom domain resolver
  router.get('/domain-lookup', async (req: Request, res: Response): Promise<void> => {
    try {
      const host = String(req.query.host || '').toLowerCase().trim().split(':')[0];
      if (!host) {
        res.status(400).json({ success: false, error: { code: 'INVALID_HOST', message: 'host query parameter required' } });
        return;
      }

      const published = await PublishedSite.findOne({ customDomain: host, isActive: true });
      if (!published) {
        res.status(404).json({ success: false, error: { code: 'DOMAIN_NOT_FOUND', message: 'No active site bound to this custom domain' } });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          portfolio: published.snapshot,
          publishVersion: published.publishVersion,
          publishedAt: published.publishedAt,
          slug: published.slug,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: 'DOMAIN_LOOKUP_ERROR', message: err.message },
      });
    }
  });

  // POST /api/v1/public/analytics/track — Track real visitor view & update daily rollup
  router.post('/analytics/track', async (req: Request, res: Response): Promise<void> => {
    try {
      const { slug, pageSlug = '', visitorId, sessionId, source = 'direct', country = 'Unknown', device = 'desktop', browser = 'Other' } =
        req.body || {};

      if (!slug || !visitorId || !sessionId) {
        res.status(400).json({ success: false, error: { code: 'INVALID_PAYLOAD', message: 'slug, visitorId, and sessionId are required' } });
        return;
      }

      const published = await PublishedSite.findOne({ slug: String(slug).toLowerCase().trim(), isActive: true });
      if (!published) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Published portfolio not found' } });
        return;
      }

      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10);
      const dayStart = new Date(`${dateStr}T00:00:00.000Z`);

      const existingVisitorToday = await AnalyticsEvent.findOne({
        portfolioId: published.portfolioId,
        visitorId: String(visitorId),
        occurredAt: { $gte: dayStart },
      });
      const existingSessionToday = await AnalyticsEvent.findOne({
        portfolioId: published.portfolioId,
        sessionId: String(sessionId),
        occurredAt: { $gte: dayStart },
      });

      await new AnalyticsEvent({
        portfolioId: published.portfolioId,
        slug: published.slug,
        pageSlug: String(pageSlug),
        visitorId: String(visitorId),
        sessionId: String(sessionId),
        source: String(source),
        country: String(country),
        device: String(device),
        browser: String(browser),
        occurredAt: now,
      }).save();

      const deviceField = device === 'mobile' ? 'devices.mobile' : device === 'tablet' ? 'devices.tablet' : 'devices.desktop';
      const rollup = await Analytics.findOneAndUpdate(
        { portfolioId: published.portfolioId, date: dateStr },
        {
          $inc: {
            views: 1,
            uniqueVisitors: existingVisitorToday ? 0 : 1,
            sessions: existingSessionToday ? 0 : 1,
            [deviceField]: 1,
          },
        },
        { upsert: true, new: true }
      );

      // Update categorical breakdowns accurately
      const bumpArrayCount = <T extends Record<string, any>>(arr: T[], keyField: string, keyVal: string) => {
        const found = arr.find((item) => item[keyField] === keyVal) as (T & { count: number }) | undefined;
        if (found) found.count += 1;
        else arr.push({ [keyField]: keyVal, count: 1 } as unknown as T);
      };

      bumpArrayCount(rollup.referrers, 'source', String(source || 'direct'));
      bumpArrayCount(rollup.countries, 'country', String(country || 'Unknown'));
      bumpArrayCount(rollup.browsers, 'browser', String(browser || 'Other'));
      bumpArrayCount(rollup.pages, 'pageSlug', String(pageSlug || '/'));
      rollup.markModified('referrers');
      rollup.markModified('countries');
      rollup.markModified('browsers');
      rollup.markModified('pages');
      await rollup.save();

      res.status(201).json({ success: true, data: { recorded: true } });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: 'ANALYTICS_TRACK_ERROR', message: process.env.NODE_ENV === 'production' ? 'Failed to track view' : err.message },
      });
    }
  });

  // GET /api/v1/public/sitemap.xml — Dynamic SEO sitemap for published portfolios
  router.get('/sitemap.xml', async (_req: Request, res: Response): Promise<void> => {
    try {
      const domain = process.env.APP_DOMAIN || 'pagecraft.app';
      const sites = await PublishedSite.find({ isActive: true }).select('slug snapshot updatedAt').limit(1000);
      const urls: string[] = [];

      for (const site of sites) {
        if (site.snapshot?.settings?.allowSearchIndexing === false) continue;
        const lastmod = new Date(site.updatedAt || Date.now()).toISOString().slice(0, 10);
        urls.push(`<url><loc>https://${domain}/${site.slug}</loc><lastmod>${lastmod}</lastmod></url>`);
        for (const page of site.snapshot?.pages || []) {
          if (page.isVisible !== false && !page.isHomePage && page.slug) {
            urls.push(`<url><loc>https://${domain}/${site.slug}/${page.slug}</loc><lastmod>${lastmod}</lastmod></url>`);
          }
        }
      }

      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
      res.setHeader('Content-Type', 'application/xml');
      res.status(200).send(xml);
    } catch {
      res.status(500).send('');
    }
  });

  // GET /api/v1/public/resumes/:shareSlug — Public Online / Embedded redacted resume snapshot
  router.get('/resumes/:shareSlug', async (req: Request, res: Response): Promise<void> => {
    try {
      const shareSlug = String(req.params.shareSlug || '').toLowerCase().trim();
      const share = await ResumeShare.findOne({ publicSlug: shareSlug, isActive: true });
      if (!share) {
        res.status(404).json({
          success: false,
          error: { code: 'RESUME_SHARE_NOT_FOUND', message: 'Resume link is private, expired, or revoked.' },
        });
        return;
      }

      const underlying = await Resume.findById(share.resumeId).select('_id');
      if (!underlying) {
        res.status(404).json({
          success: false,
          error: { code: 'RESUME_SHARE_NOT_FOUND', message: 'Connected resume is no longer available.' },
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        success: true,
        data: {
          shareSlug: share.publicSlug,
          title: share.title,
          allowedModes: share.allowedModes,
          snapshot: share.versionSnapshot,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'PUBLIC_RESUME_ERROR', message: err.message } });
    }
  });

  // GET /api/v1/public/resumes/:shareSlug/pdf — Public Download PDF built strictly from redacted snapshot
  router.get('/resumes/:shareSlug/pdf', async (req: Request, res: Response): Promise<void> => {
    try {
      const shareSlug = String(req.params.shareSlug || '').toLowerCase().trim();
      const share = await ResumeShare.findOne({ publicSlug: shareSlug, isActive: true });
      if (!share || !share.allowedModes.includes('download')) {
        res.status(404).json({
          success: false,
          error: { code: 'RESUME_SHARE_NOT_FOUND', message: 'Resume PDF download is private or revoked.' },
        });
        return;
      }

      const underlying = await Resume.findById(share.resumeId).select('_id');
      if (!underlying) {
        res.status(404).json({
          success: false,
          error: { code: 'RESUME_SHARE_NOT_FOUND', message: 'Connected resume no longer exists.' },
        });
        return;
      }

      const atsMode = req.query.ats === 'true';
      const { buffer } = await generateResumePdfBuffer(
        {
          id: share.resumeId.toString(),
          userId: share.userId.toString(),
          ...share.versionSnapshot,
          isPrivate: false,
          syncStatus: { linkedToProfile: false, customizedFields: [], pendingConflicts: [] },
          createdAt: share.createdAt.toISOString(),
          updatedAt: share.updatedAt.toISOString(),
        } as any,
        { atsMode }
      );

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Disposition', `attachment; filename="${share.publicSlug}.pdf"`);
      res.status(200).send(buffer);
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'PUBLIC_RESUME_PDF_ERROR', message: err.message } });
    }
  });

  return router;
}
