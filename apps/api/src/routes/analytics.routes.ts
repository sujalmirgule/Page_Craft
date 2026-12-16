import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requirePortfolioAccess } from '../middleware/rbac.js';
import { Analytics } from '../models/Analytics.js';

export function createAnalyticsRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/analytics/portfolios/:portfolioId?days=30 — Full approved analytics breakdown
  router.get(
    '/portfolios/:portfolioId',
    requirePortfolioAccess('portfolio:read'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const days = Math.min(Math.max(Number(req.query.days) || 30, 1), 365);
        const endDate = new Date().toISOString().slice(0, 10);
        const startDate = new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

        const dailyRecords = await Analytics.findByPortfolioAndRange(portfolio._id, startDate, endDate);

        const sourceTotals = new Map<string, number>();
        const countryTotals = new Map<string, number>();
        const browserTotals = new Map<string, number>();
        const pageTotals = new Map<string, number>();

        let totalViews = 0;
        let totalVisitors = 0;
        let totalSessions = 0;
        const deviceTotals = { desktop: 0, mobile: 0, tablet: 0 };

        for (const day of dailyRecords) {
          totalViews += day.views || 0;
          totalVisitors += day.uniqueVisitors || 0;
          totalSessions += day.sessions || 0;
          deviceTotals.desktop += day.devices?.desktop || 0;
          deviceTotals.mobile += day.devices?.mobile || 0;
          deviceTotals.tablet += day.devices?.tablet || 0;

          for (const r of day.referrers || []) {
            sourceTotals.set(r.source, (sourceTotals.get(r.source) || 0) + r.count);
          }
          for (const c of day.countries || []) {
            countryTotals.set(c.country, (countryTotals.get(c.country) || 0) + c.count);
          }
          for (const b of day.browsers || []) {
            browserTotals.set(b.browser, (browserTotals.get(b.browser) || 0) + b.count);
          }
          for (const p of day.pages || []) {
            pageTotals.set(p.pageSlug, (pageTotals.get(p.pageSlug) || 0) + p.count);
          }
        }

        const toSortedList = (map: Map<string, number>, keyName: string) =>
          Array.from(map.entries())
            .map(([k, count]) => ({ [keyName]: k, count }))
            .sort((a, b) => Number(b.count) - Number(a.count));

        res.status(200).json({
          success: true,
          data: {
            portfolioId: portfolio._id.toString(),
            range: { startDate, endDate, days },
            summary: {
              views: totalViews,
              visitors: totalVisitors,
              sessions: totalSessions,
            },
            devices: deviceTotals,
            sources: toSortedList(sourceTotals, 'source'),
            countries: toSortedList(countryTotals, 'country'),
            browsers: toSortedList(browserTotals, 'browser'),
            pages: toSortedList(pageTotals, 'pageSlug'),
            daily: dailyRecords.map((d) => ({
              date: d.date,
              views: d.views,
              uniqueVisitors: d.uniqueVisitors,
              sessions: d.sessions,
            })),
          },
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'ANALYTICS_FETCH_ERROR', message: err.message } });
      }
    }
  );

  return router;
}
