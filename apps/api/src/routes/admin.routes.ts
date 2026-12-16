import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requireSuperAdmin } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { Portfolio } from '../models/Portfolio.js';
import { PublishedSite } from '../models/PublishedSite.js';
import { ShowcaseEntry } from '../models/ShowcaseEntry.js';
import { ShowcaseComment } from '../models/ShowcaseInteraction.js';
import { ReusableDesign } from '../models/ReusableDesign.js';
import { PaymentTransaction } from '../models/PaymentTransaction.js';
import { AuditLog } from '../models/AuditLog.js';
import { createUserNotification } from '../services/notifications.js';

const ModerateItemSchema = z.object({
  status: z.enum(['approved', 'pending', 'flagged', 'removed']),
  note: z.string().max(300).optional(),
  isFeatured: z.boolean().optional(),
});

const UpdateUserStatusSchema = z.object({
  isActive: z.boolean(),
  bannedReason: z.string().max(300).optional(),
});

export function createAdminRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret), requireSuperAdmin());

  // GET /api/v1/admin/overview — Live platform counts across real MongoDB collections
  router.get('/overview', async (_req: Request, res: Response): Promise<void> => {
    try {
      const [
        totalUsers,
        proUsers,
        businessUsers,
        totalWorkspaces,
        totalPortfolios,
        publishedSites,
        showcaseCount,
        designsCount,
        capturedTxs,
      ] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ plan: 'pro' }),
        User.countDocuments({ plan: 'business' }),
        Workspace.countDocuments(),
        Portfolio.countDocuments(),
        PublishedSite.countDocuments({ isActive: true }),
        ShowcaseEntry.countDocuments(),
        ReusableDesign.countDocuments(),
        PaymentTransaction.find({ status: 'captured' }).select('amountInr'),
      ]);

      const totalRevenueInr = capturedTxs.reduce((acc, tx) => acc + (tx.amountInr || 0), 0);

      res.status(200).json({
        success: true,
        data: {
          users: { total: totalUsers, pro: proUsers, business: businessUsers },
          workspaces: totalWorkspaces,
          portfolios: { drafts: totalPortfolios, published: publishedSites },
          community: { showcaseEntries: showcaseCount, reusableDesigns: designsCount },
          totalRevenueInr,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ADMIN_OVERVIEW_ERROR', message: err.message } });
    }
  });

  // GET /api/v1/admin/moderation — Inspect Showcase entries, Comments, and Reusable Designs for moderation
  router.get('/moderation', async (_req: Request, res: Response): Promise<void> => {
    try {
      const [showcaseEntries, reusableDesigns, recentComments] = await Promise.all([
        ShowcaseEntry.find().sort({ createdAt: -1 }).limit(50),
        ReusableDesign.find().sort({ createdAt: -1 }).limit(50),
        ShowcaseComment.find().sort({ createdAt: -1 }).limit(50),
      ]);

      res.status(200).json({
        success: true,
        data: { showcaseEntries, reusableDesigns, recentComments },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ADMIN_MOD_ERROR', message: err.message } });
    }
  });

  // PATCH /api/v1/admin/moderation/:kind/:id — Moderate showcase entry, design, or comment
  router.patch(
    '/moderation/:kind/:id',
    validateBody(ModerateItemSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const kind = String(req.params.kind);
        const id = String(req.params.id);
        if (!mongoose.isValidObjectId(id)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid item ID' } });
          return;
        }

        const { status, note, isFeatured } = req.body;
        let target: any = null;

        if (kind === 'showcase') {
          target = await ShowcaseEntry.findByIdAndUpdate(
            id,
            {
              $set: {
                moderationStatus: status,
                ...(note !== undefined ? { moderationNote: note } : {}),
                ...(isFeatured !== undefined ? { isFeatured } : {}),
              },
            },
            { new: true }
          );
          if (target) {
            await createUserNotification({
              userId: target.authorId,
              type: 'moderation_notice',
              title: 'Showcase Moderation Update',
              message: `Your showcase entry "${target.title}" status is now ${status}.`,
            });
          }
        } else if (kind === 'design') {
          target = await ReusableDesign.findByIdAndUpdate(
            id,
            {
              $set: {
                moderationStatus: status,
                ...(note !== undefined ? { moderationNote: note } : {}),
              },
            },
            { new: true }
          );
        } else if (kind === 'comment') {
          const mapped = status === 'pending' ? 'flagged' : status;
          target = await ShowcaseComment.findByIdAndUpdate(
            id,
            { $set: { moderationStatus: mapped } },
            { new: true }
          );
        } else {
          res.status(400).json({ success: false, error: { code: 'INVALID_KIND', message: 'kind must be showcase, design, or comment' } });
          return;
        }

        if (!target) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Target moderation item not found' } });
          return;
        }

        await new AuditLog({
          userId: new mongoose.Types.ObjectId(req.user!.id),
          action: `ADMIN_MODERATE_${kind.toUpperCase()}`,
          targetEntity: kind,
          targetId: id,
          metadata: { status, note, isFeatured },
        }).save();

        res.status(200).json({ success: true, data: target });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'ADMIN_MODERATE_ERROR', message: err.message } });
      }
    }
  );

  // GET /api/v1/admin/users
  router.get('/users', async (_req: Request, res: Response): Promise<void> => {
    try {
      const users = await User.find().sort({ createdAt: -1 }).limit(100);
      res.status(200).json({ success: true, data: users });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ADMIN_USERS_ERROR', message: err.message } });
    }
  });

  // PATCH /api/v1/admin/users/:userId/status — Suspend / activate account & revoke sessions immediately
  router.patch(
    '/users/:userId/status',
    validateBody(UpdateUserStatusSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const userId = String(req.params.userId);
        if (!mongoose.isValidObjectId(userId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid userId' } });
          return;
        }
        if (userId === req.user!.id && req.body.isActive === false) {
          res.status(400).json({ success: false, error: { code: 'SELF_BAN_FORBIDDEN', message: 'Cannot suspend your own admin account' } });
          return;
        }

        const updated = await User.findByIdAndUpdate(
          userId,
          {
            $set: {
              isActive: req.body.isActive,
              isBanned: !req.body.isActive,
              ...(req.body.bannedReason ? { bannedReason: req.body.bannedReason } : {}),
            },
            $inc: { tokenVersion: 1 },
          },
          { new: true }
        );

        if (!updated) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'User not found' } });
          return;
        }

        await new AuditLog({
          userId: new mongoose.Types.ObjectId(req.user!.id),
          action: req.body.isActive ? 'ADMIN_REACTIVATE_USER' : 'ADMIN_SUSPEND_USER',
          targetEntity: 'user',
          targetId: userId,
          metadata: { reason: req.body.bannedReason },
        }).save();

        res.status(200).json({ success: true, data: updated });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'ADMIN_USER_STATUS_ERROR', message: err.message } });
      }
    }
  );

  // GET /api/v1/admin/audit-logs
  router.get('/audit-logs', async (_req: Request, res: Response): Promise<void> => {
    try {
      const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
      res.status(200).json({ success: true, data: logs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ADMIN_AUDIT_ERROR', message: err.message } });
    }
  });

  return router;
}
