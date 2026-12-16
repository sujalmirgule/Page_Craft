import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/authenticate.js';
import { Portfolio } from '../models/Portfolio.js';
import { PortfolioTrash } from '../models/PortfolioTrash.js';
import { Workspace } from '../models/Workspace.js';
import { validatePortfolioSlug } from '@pagecraft/validation';
import { can } from '@pagecraft/permissions';

export function createTrashRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/trash — List non-expired trashed portfolios in accessible workspaces
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const workspaces = await Workspace.findByUser(req.user!.id);
      const workspaceIds = workspaces.map((w) => w._id);

      const items = await PortfolioTrash.find({
        workspaceId: { $in: workspaceIds },
        expiresAt: { $gt: new Date() },
      }).sort({ deletedAt: -1 });

      res.status(200).json({
        success: true,
        data: items,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: {
          code: 'TRASH_LIST_ERROR',
          message: process.env.NODE_ENV === 'production' ? 'Failed to list trashed portfolios' : err.message,
        },
      });
    }
  });

  // POST /api/v1/trash/:trashId/restore — Restore trashed portfolio to active collection
  router.post('/:trashId/restore', async (req: Request, res: Response): Promise<void> => {
    try {
      const trashId = Array.isArray(req.params.trashId) ? req.params.trashId[0] : req.params.trashId;
      if (!mongoose.isValidObjectId(trashId)) {
        res.status(400).json({
          success: false,
          error: { code: 'INVALID_ID', message: 'Invalid trash identifier' },
        });
        return;
      }

      const trashEntry = await PortfolioTrash.findById(trashId);
      if (!trashEntry || trashEntry.expiresAt <= new Date()) {
        res.status(404).json({
          success: false,
          error: { code: 'TRASH_NOT_FOUND', message: 'Trashed portfolio not found or retention period expired' },
        });
        return;
      }

      const workspace = await Workspace.findById(trashEntry.workspaceId);
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const role = isSuperAdmin ? 'owner' : workspace?.getMemberRole(req.user!.id);
      if (!role || !can(role, 'portfolio:delete')) {
        res.status(403).json({
          success: false,
          error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Only workspace owners or administrators can restore portfolios' },
        });
        return;
      }

      let restoreSlug = trashEntry.originalSlug;
      if (typeof req.body?.slug === 'string' && req.body.slug.trim()) {
        const check = validatePortfolioSlug(req.body.slug);
        if (!check.valid) {
          res.status(400).json({
            success: false,
            error: { code: check.code || 'INVALID_SLUG', message: check.error || 'Invalid slug' },
          });
          return;
        }
        restoreSlug = check.normalized;
      }

      const collision = await Portfolio.findBySlug(restoreSlug);
      if (collision) {
        restoreSlug = `${restoreSlug.slice(0, 38)}-${Date.now().toString(36)}`.replace(/-+/g, '-');
      }

      const snap = trashEntry.snapshot;
      const restored = new Portfolio({
        _id: trashEntry.originalPortfolioId,
        schemaVersion: snap.schemaVersion ?? 1,
        ownerId: trashEntry.ownerId,
        workspaceId: trashEntry.workspaceId,
        slug: restoreSlug,
        title: snap.title || trashEntry.title,
        editorMode: snap.editorMode ?? 'blocks',
        localComponents: snap.localComponents ?? [],
        isPublished: false,
        settings: snap.settings,
        seo: snap.seo,
        theme: snap.theme,
        navigation: snap.navigation,
        pages: snap.pages,
      });

      await restored.save();
      await PortfolioTrash.findByIdAndDelete(trashEntry._id);

      res.status(200).json({
        success: true,
        data: restored,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: {
          code: 'TRASH_RESTORE_ERROR',
          message: process.env.NODE_ENV === 'production' ? 'Failed to restore portfolio' : err.message,
        },
      });
    }
  });

  // DELETE /api/v1/trash/:trashId — Permanently purge portfolio from Trash
  router.delete('/:trashId', async (req: Request, res: Response): Promise<void> => {
    try {
      const trashId = Array.isArray(req.params.trashId) ? req.params.trashId[0] : req.params.trashId;
      if (!mongoose.isValidObjectId(trashId)) {
        res.status(400).json({
          success: false,
          error: { code: 'INVALID_ID', message: 'Invalid trash identifier' },
        });
        return;
      }

      const trashEntry = await PortfolioTrash.findById(trashId);
      if (!trashEntry) {
        res.status(404).json({
          success: false,
          error: { code: 'TRASH_NOT_FOUND', message: 'Trashed portfolio not found' },
        });
        return;
      }

      const workspace = await Workspace.findById(trashEntry.workspaceId);
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const role = isSuperAdmin ? 'owner' : workspace?.getMemberRole(req.user!.id);
      if (!role || !can(role, 'portfolio:delete')) {
        res.status(403).json({
          success: false,
          error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Only workspace owners or administrators can permanently delete portfolios' },
        });
        return;
      }

      await PortfolioTrash.findByIdAndDelete(trashEntry._id);

      res.status(200).json({
        success: true,
        data: { id: trashId, message: 'Portfolio permanently deleted' },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: {
          code: 'TRASH_PURGE_ERROR',
          message: process.env.NODE_ENV === 'production' ? 'Failed to permanently delete portfolio' : err.message,
        },
      });
    }
  });

  return router;
}
