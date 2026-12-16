import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { requirePortfolioAccess } from '../middleware/rbac.js';
import { getPlanEntitlements } from '../services/entitlements.js';
import { generateAtsPdfBuffer } from '../services/pdf.js';
import { dispatchBackgroundJob, QUEUE_NAMES } from '../services/queue.js';
import { JobRecord } from '../models/JobRecord.js';
import type { IPortfolioDocument } from '../models/Portfolio.js';
import type { PortfolioDocument } from '@pagecraft/types';

function toPlain(p: IPortfolioDocument): PortfolioDocument {
  const raw: any = typeof p.toObject === 'function' ? p.toObject() : p;
  return {
    id: (raw._id ?? p._id).toString(),
    schemaVersion: raw.schemaVersion ?? 1,
    ownerId: raw.ownerId?.toString?.() ?? String(raw.ownerId),
    workspaceId: raw.workspaceId?.toString?.() ?? String(raw.workspaceId),
    slug: raw.slug,
    title: raw.title,
    isPublished: Boolean(raw.isPublished),
    settings: raw.settings ?? { allowSearchIndexing: true },
    seo: raw.seo ?? { metaTitle: '', metaDescription: '' },
    theme: raw.theme,
    navigation: raw.navigation ?? { showNavbar: true, sticky: true, links: [] },
    pages: Array.isArray(raw.pages) ? raw.pages : [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function registerExportRoutes(router: Router): void {
  // GET /api/v1/portfolios/:portfolioId/export/ats-pdf — Server-side selectable-text ATS PDF
  router.get(
    '/:portfolioId/export/ats-pdf',
    requirePortfolioAccess('portfolio:read'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const entitlements = getPlanEntitlements(req.user!.plan);
        const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
        if (!isSuperAdmin && !entitlements.atsPdfExportAllowed) {
          res.status(403).json({
            success: false,
            error: {
              code: 'PLAN_UPGRADE_REQUIRED',
              message: 'Server-side ATS PDF export requires Pro or Business plan.',
            },
          });
          return;
        }

        const pdfBuffer = await generateAtsPdfBuffer(toPlain(portfolio));
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${portfolio.slug}-ats-resume.pdf"`);
        res.status(200).send(pdfBuffer);
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'ATS_PDF_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to generate ATS PDF' : err.message,
          },
        });
      }
    }
  );

  // POST /api/v1/portfolios/:portfolioId/export/ats-pdf-job — Enqueue BullMQ background ATS job
  router.post(
    '/:portfolioId/export/ats-pdf-job',
    requirePortfolioAccess('portfolio:read'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const entitlements = getPlanEntitlements(req.user!.plan);
        const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
        if (!isSuperAdmin && !entitlements.atsPdfExportAllowed) {
          res.status(403).json({
            success: false,
            error: {
              code: 'PLAN_UPGRADE_REQUIRED',
              message: 'Server-side ATS PDF export requires Pro or Business plan.',
            },
          });
          return;
        }

        const dispatch = await dispatchBackgroundJob(QUEUE_NAMES.PDF_ATS, 'generate-ats-pdf', {
          portfolioId: portfolio._id.toString(),
          userId: req.user!.id,
        });

        const record = new JobRecord({
          userId: new mongoose.Types.ObjectId(req.user!.id),
          workspaceId: portfolio.workspaceId,
          portfolioId: portfolio._id,
          queueName: QUEUE_NAMES.PDF_ATS,
          bullJobId: dispatch.bullJobId,
          status: dispatch.queued ? 'queued' : 'failed',
          ...(!dispatch.queued ? { errorMessage: dispatch.reason } : {}),
        });
        await record.save();

        res.status(dispatch.queued ? 202 : 200).json({
          success: true,
          data: {
            jobId: record._id.toString(),
            queued: dispatch.queued,
            directDownloadUrl: `/api/v1/portfolios/${portfolio._id.toString()}/export/ats-pdf`,
            message: dispatch.queued
              ? 'ATS PDF generation queued on BullMQ worker'
              : 'Redis worker unavailable; use direct synchronous ATS PDF endpoint',
          },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: { code: 'ATS_JOB_ERROR', message: err.message },
        });
      }
    }
  );
}
