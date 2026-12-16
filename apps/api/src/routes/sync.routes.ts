import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { SyncApplyValidator, SyncPreviewValidator } from '@pagecraft/validation';
import { SyncAuditEvent } from '../models/SyncAuditEvent.js';
import { applySyncPlan, previewSync, rollbackSyncEvent } from '../services/syncEngine.js';

export function createSyncRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // POST /api/v1/sync/preview — Inspect non-conflicting updates vs conflicts before modifying target
  router.post(
    '/preview',
    validateBody(SyncPreviewValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const result = await previewSync({
          userId: req.user!.id,
          direction: req.body.direction,
          targetId: req.body.targetId,
        });
        res.status(200).json({
          success: true,
          data: result,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        const notFound = ['PROFILE_NOT_FOUND', 'RESUME_NOT_FOUND', 'PORTFOLIO_NOT_FOUND'].includes(err?.message);
        res.status(notFound ? 404 : 500).json({
          success: false,
          error: { code: err?.message || 'SYNC_PREVIEW_ERROR', message: err.message },
        });
      }
    }
  );

  // POST /api/v1/sync/apply — Apply selected updates & record reversible snapshot
  router.post(
    '/apply',
    validateBody(SyncApplyValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const result = await applySyncPlan({
          userId: req.user!.id,
          direction: req.body.direction,
          targetId: req.body.targetId,
          resolutions: req.body.resolutions || {},
          fieldsToSync: req.body.fieldsToSync,
        });
        res.status(200).json({
          success: true,
          data: result,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        const notFound = ['PROFILE_NOT_FOUND', 'RESUME_NOT_FOUND', 'PORTFOLIO_NOT_FOUND'].includes(err?.message);
        res.status(notFound ? 404 : 500).json({
          success: false,
          error: { code: err?.message || 'SYNC_APPLY_ERROR', message: err.message },
        });
      }
    }
  );

  // GET /api/v1/sync/history — Recent sync audit events for transparency & rollback
  router.get('/history', async (req: Request, res: Response): Promise<void> => {
    try {
      const events = await SyncAuditEvent.find({ userId: req.user!.id })
        .sort({ createdAt: -1 })
        .limit(20)
        .select('_id direction targetType targetId appliedFields conflictResolutions rolledBackAt createdAt');
      res.status(200).json({
        success: true,
        data: events.map((e) => ({
          id: e._id.toString(),
          direction: e.direction,
          targetType: e.targetType,
          targetId: e.targetId,
          appliedFields: e.appliedFields,
          rolledBackAt: e.rolledBackAt?.toISOString?.() || null,
          createdAt: e.createdAt.toISOString(),
        })),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'SYNC_HISTORY_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/sync/history/:eventId/rollback — Revert applied sync cleanly
  router.post('/history/:eventId/rollback', async (req: Request, res: Response): Promise<void> => {
    try {
      const eventId = String(req.params.eventId);
      if (!mongoose.isValidObjectId(eventId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid eventId' } });
        return;
      }
      const outcome = await rollbackSyncEvent(eventId, req.user!.id);
      res.status(200).json({
        success: true,
        data: outcome,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      const status = err?.message === 'SYNC_EVENT_NOT_FOUND' ? 404 : err?.message === 'SYNC_EVENT_ALREADY_ROLLED_BACK' ? 400 : 500;
      res.status(status).json({ success: false, error: { code: err?.message || 'SYNC_ROLLBACK_ERROR', message: err.message } });
    }
  });

  return router;
}
