import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requirePortfolioAccess } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { PortfolioSnapshot, MAX_VISIBLE_SNAPSHOTS } from '../models/PortfolioSnapshot.js';
import { generateSnapshotFingerprint } from '@pagecraft/document-engine';
import { PageSchemaValidator, ThemePatchValidator } from '@pagecraft/validation';
import type { IPortfolioDocument } from '../models/Portfolio.js';
import type { PortfolioDocument } from '@pagecraft/types';

function getParam(req: Request, key: string): string {
  const raw = req.params[key];
  return Array.isArray(raw) ? raw[0] : String(raw ?? '');
}

function toPlainPortfolioDoc(portfolio: IPortfolioDocument): PortfolioDocument {
  const raw: any = typeof portfolio.toObject === 'function' ? portfolio.toObject() : portfolio;
  return {
    id: (raw._id ?? portfolio._id).toString(),
    schemaVersion: raw.schemaVersion ?? 1,
    ownerId: raw.ownerId?.toString?.() ?? String(raw.ownerId),
    workspaceId: raw.workspaceId?.toString?.() ?? String(raw.workspaceId),
    slug: raw.slug,
    title: raw.title,
    editorMode: raw.editorMode ?? 'blocks',
    localComponents: Array.isArray(raw.localComponents) ? raw.localComponents : [],
    isPublished: Boolean(raw.isPublished),
    ...(raw.publishedAt ? { publishedAt: new Date(raw.publishedAt).toISOString() } : {}),
    settings: raw.settings ?? { allowSearchIndexing: true },
    seo: raw.seo ?? { metaTitle: '', metaDescription: '' },
    theme: raw.theme,
    navigation: raw.navigation ?? { showNavbar: true, sticky: true, links: [] },
    pages: Array.isArray(raw.pages) ? raw.pages : [],
    createdAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : new Date().toISOString(),
  };
}

export async function recordPortfolioSnapshot(
  portfolio: IPortfolioDocument,
  userId: string,
  label: string,
  trigger: 'manual' | 'autosave' | 'publish' | 'restore'
) {
  const plainDoc = toPlainPortfolioDoc(portfolio);
  const fingerprint = generateSnapshotFingerprint(plainDoc);

  const latest = await PortfolioSnapshot.findOne({ portfolioId: portfolio._id }).sort({ versionNumber: -1 });
  const nextVersion = (latest?.versionNumber ?? 0) + 1;

  const snapshot = new PortfolioSnapshot({
    portfolioId: portfolio._id,
    workspaceId: portfolio.workspaceId,
    createdBy: new mongoose.Types.ObjectId(userId),
    label,
    trigger,
    versionNumber: nextVersion,
    fingerprint,
    documentSnapshot: plainDoc,
  });

  await snapshot.save();

  // Retain last 5 user-visible snapshots
  const allSnapshots = await PortfolioSnapshot.find({ portfolioId: portfolio._id })
    .sort({ versionNumber: -1 })
    .select('_id');
  if (allSnapshots.length > MAX_VISIBLE_SNAPSHOTS) {
    const idsToDelete = allSnapshots.slice(MAX_VISIBLE_SNAPSHOTS).map((s) => s._id);
    await PortfolioSnapshot.deleteMany({ _id: { $in: idsToDelete } });
  }

  return snapshot;
}

const CreateSnapshotValidator = z.object({
  label: z.string().min(1).max(120).optional(),
});

const AutosaveValidator = z.object({
  title: z.string().min(1).max(120).optional(),
  editorMode: z.enum(['blocks', 'hybrid', 'freeform']).optional(),
  localComponents: z.array(z.record(z.any())).max(50).optional(),
  pages: z.array(PageSchemaValidator).min(1).optional(),
  navigation: z
    .object({
      showNavbar: z.boolean(),
      sticky: z.boolean(),
      links: z.array(z.object({ label: z.string().min(1), pageId: z.string().min(1) })),
    })
    .optional(),
  theme: ThemePatchValidator.optional(),
  seo: z
    .object({
      metaTitle: z.string().max(120).optional(),
      metaDescription: z.string().max(300).optional(),
      ogImageUrl: z.string().url().optional().or(z.literal('')),
    })
    .optional(),
  settings: z
    .object({
      faviconUrl: z.string().url().optional().or(z.literal('')),
      googleAnalyticsId: z.string().max(40).optional().or(z.literal('')),
      allowSearchIndexing: z.boolean().optional(),
    })
    .optional(),
  createCheckpoint: z.boolean().optional(),
  expectedUpdatedAt: z.string().optional(),
});

export function registerVersioningRoutes(router: Router): void {
  // GET /api/v1/portfolios/:portfolioId/versions — List up to last 5 visible snapshots
  router.get(
    '/:portfolioId/versions',
    requirePortfolioAccess('portfolio:read'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const versions = await PortfolioSnapshot.find({ portfolioId: portfolio._id })
          .sort({ versionNumber: -1 })
          .limit(MAX_VISIBLE_SNAPSHOTS);

        res.status(200).json({
          success: true,
          data: versions,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'LIST_VERSIONS_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to list versions' : err.message,
          },
        });
      }
    }
  );

  // POST /api/v1/portfolios/:portfolioId/versions — Create manual version snapshot
  router.post(
    '/:portfolioId/versions',
    requirePortfolioAccess('portfolio:update'),
    validateBody(CreateSnapshotValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const label = req.body?.label?.trim() || `Manual Save (${new Date().toISOString().slice(0, 16).replace('T', ' ')})`;
        const snapshot = await recordPortfolioSnapshot(portfolio, req.user!.id, label, 'manual');

        res.status(201).json({
          success: true,
          data: snapshot,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'CREATE_VERSION_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to create snapshot' : err.message,
          },
        });
      }
    }
  );

  // POST /api/v1/portfolios/:portfolioId/versions/:versionId/restore — Restore snapshot onto draft
  router.post(
    '/:portfolioId/versions/:versionId/restore',
    requirePortfolioAccess('portfolio:update'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const versionId = getParam(req, 'versionId');
        if (!mongoose.isValidObjectId(versionId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid snapshot ID' } });
          return;
        }

        const snapshot = await PortfolioSnapshot.findOne({ _id: versionId, portfolioId: portfolio._id });
        if (!snapshot) {
          res.status(404).json({ success: false, error: { code: 'VERSION_NOT_FOUND', message: 'Snapshot not found' } });
          return;
        }

        const restoredDoc = snapshot.documentSnapshot;
        portfolio.title = restoredDoc.title || portfolio.title;
        portfolio.pages = restoredDoc.pages;
        portfolio.navigation = restoredDoc.navigation;
        portfolio.theme = restoredDoc.theme;
        if (restoredDoc.seo) portfolio.seo = restoredDoc.seo;
        if (restoredDoc.settings) portfolio.settings = restoredDoc.settings;

        portfolio.markModified('pages');
        portfolio.markModified('navigation');
        portfolio.markModified('theme');
        await portfolio.save();

        await recordPortfolioSnapshot(portfolio, req.user!.id, `Restored from v${snapshot.versionNumber}`, 'restore');

        res.status(200).json({
          success: true,
          data: portfolio,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'RESTORE_VERSION_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to restore snapshot' : err.message,
          },
        });
      }
    }
  );

  // PUT /api/v1/portfolios/:portfolioId/autosave — Debounced editor document autosave
  router.put(
    '/:portfolioId/autosave',
    requirePortfolioAccess('portfolio:update'),
    validateBody(AutosaveValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const { title, editorMode, localComponents, pages, navigation, theme, seo, settings, createCheckpoint, expectedUpdatedAt } = req.body;

        if (expectedUpdatedAt && portfolio.updatedAt) {
          const clientMs = new Date(expectedUpdatedAt).getTime();
          const serverMs = new Date(portfolio.updatedAt).getTime();
          if (Number.isFinite(clientMs) && Number.isFinite(serverMs) && serverMs > clientMs) {
            res.status(409).json({
              success: false,
              error: {
                code: 'SAVE_CONFLICT',
                message: 'A newer version of this portfolio was saved elsewhere. Refresh or resolve conflicts to avoid overwriting changes.',
                details: { serverUpdatedAt: portfolio.updatedAt.toISOString(), serverPortfolio: portfolio },
              },
            });
            return;
          }
        }

        if (title !== undefined) portfolio.title = title.trim();
        if (editorMode !== undefined) portfolio.editorMode = editorMode;
        if (localComponents !== undefined) {
          portfolio.localComponents = localComponents;
          portfolio.markModified('localComponents');
        }
        if (pages !== undefined) {
          portfolio.pages = pages;
          portfolio.markModified('pages');
        }
        if (navigation !== undefined) {
          const validPageIds = new Set(portfolio.pages.map((p) => p.id));
          portfolio.navigation = {
            ...navigation,
            links: navigation.links.filter((l: { pageId: string }) => validPageIds.has(l.pageId)),
          };
          portfolio.markModified('navigation');
        }
        if (theme !== undefined) {
          portfolio.theme = {
            ...portfolio.theme,
            ...theme,
            colorPalette: theme.colorPalette
              ? { ...portfolio.theme.colorPalette, ...theme.colorPalette }
              : portfolio.theme.colorPalette,
          };
          portfolio.markModified('theme');
        }
        if (seo !== undefined) {
          portfolio.seo = { ...portfolio.seo, ...seo };
        }
        if (settings !== undefined) {
          portfolio.settings = { ...portfolio.settings, ...settings };
        }

        await portfolio.save();

        if (createCheckpoint) {
          await recordPortfolioSnapshot(
            portfolio,
            req.user!.id,
            `Autosave Checkpoint (${new Date().toISOString().slice(11, 16)} UTC)`,
            'autosave'
          );
        }

        res.status(200).json({
          success: true,
          data: {
            portfolio,
            savedAt: new Date().toISOString(),
          },
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'AUTOSAVE_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to autosave portfolio' : err.message,
          },
        });
      }
    }
  );
}
