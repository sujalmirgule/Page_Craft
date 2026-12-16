import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { Asset } from '../models/Asset.js';
import { Workspace } from '../models/Workspace.js';
import { JobRecord } from '../models/JobRecord.js';
import { signCloudinaryUploadParams, destroyCloudinaryAsset } from '../services/cloudinary.js';
import { ProviderNotConfiguredError } from '../services/entitlements.js';
import { dispatchBackgroundJob, QUEUE_NAMES } from '../services/queue.js';
import { can } from '@pagecraft/permissions';

const SignUploadSchema = z.object({
  workspaceId: z.string().min(1),
  portfolioId: z.string().optional(),
  folder: z.string().max(100).optional(),
});

const ConfirmAssetSchema = z.object({
  workspaceId: z.string().min(1),
  portfolioId: z.string().optional(),
  publicId: z.string().min(1),
  secureUrl: z.string().url(),
  resourceType: z.enum(['image', 'raw', 'video']).default('image'),
  format: z.string().max(20).default('webp'),
  bytes: z.number().min(0).default(0),
  width: z.number().optional(),
  height: z.number().optional(),
  originalFilename: z.string().min(1).max(200),
  folder: z.string().max(100).default('pagecraft'),
});

export function createMediaRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // POST /api/v1/media/sign-upload — Generate Cloudinary upload signature
  router.post('/sign-upload', validateBody(SignUploadSchema), async (req: Request, res: Response): Promise<void> => {
    try {
      const { workspaceId, portfolioId, folder } = req.body;
      if (!mongoose.isValidObjectId(workspaceId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid workspaceId' } });
        return;
      }

      const ws = await Workspace.findById(workspaceId);
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const role = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
      if (!ws || !role || !can(role, 'portfolio:update')) {
        res.status(403).json({ success: false, error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Media upload requires editor or owner access' } });
        return;
      }

      const targetFolder = folder || `pagecraft/${workspaceId}${portfolioId ? `/${portfolioId}` : ''}`;
      const signed = signCloudinaryUploadParams({
        folder: targetFolder,
        timestamp: Math.floor(Date.now() / 1000),
      });

      res.status(200).json({
        success: true,
        data: signed,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      if (err instanceof ProviderNotConfiguredError) {
        res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
        return;
      }
      res.status(500).json({
        success: false,
        error: { code: 'MEDIA_SIGN_ERROR', message: process.env.NODE_ENV === 'production' ? 'Failed to sign upload' : err.message },
      });
    }
  });

  // POST /api/v1/media/assets — Persist confirmed Cloudinary asset & trigger background optimization
  router.post('/assets', validateBody(ConfirmAssetSchema), async (req: Request, res: Response): Promise<void> => {
    try {
      const { workspaceId, portfolioId } = req.body;
      if (!mongoose.isValidObjectId(workspaceId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid workspaceId' } });
        return;
      }

      const ws = await Workspace.findById(workspaceId);
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const role = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
      if (!ws || !role || !can(role, 'portfolio:update')) {
        res.status(403).json({ success: false, error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Permission denied' } });
        return;
      }

      const asset = new Asset({
        workspaceId: new mongoose.Types.ObjectId(workspaceId),
        ...(portfolioId && mongoose.isValidObjectId(portfolioId)
          ? { portfolioId: new mongoose.Types.ObjectId(portfolioId) }
          : {}),
        uploadedBy: new mongoose.Types.ObjectId(req.user!.id),
        publicId: req.body.publicId,
        secureUrl: req.body.secureUrl,
        resourceType: req.body.resourceType,
        format: req.body.format,
        bytes: req.body.bytes,
        width: req.body.width,
        height: req.body.height,
        originalFilename: req.body.originalFilename,
        folder: req.body.folder,
      });

      await asset.save();

      // Queue async image optimization when Redis broker is connected
      const queueRes = await dispatchBackgroundJob(QUEUE_NAMES.ASSET_OPT, 'optimize-asset', {
        assetId: asset._id.toString(),
        publicId: asset.publicId,
      });

      if (queueRes.queued) {
        await new JobRecord({
          userId: new mongoose.Types.ObjectId(req.user!.id),
          workspaceId: asset.workspaceId,
          ...(asset.portfolioId ? { portfolioId: asset.portfolioId } : {}),
          queueName: QUEUE_NAMES.ASSET_OPT,
          bullJobId: queueRes.bullJobId,
          status: 'queued',
        }).save();
      }

      res.status(201).json({
        success: true,
        data: asset,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: 'MEDIA_SAVE_ERROR', message: process.env.NODE_ENV === 'production' ? 'Failed to register asset' : err.message },
      });
    }
  });

  // GET /api/v1/media/assets?workspaceId=...
  router.get('/assets', async (req: Request, res: Response): Promise<void> => {
    try {
      const workspaceId = typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
      let query: Record<string, any> = {};

      if (workspaceId) {
        if (!mongoose.isValidObjectId(workspaceId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid workspaceId' } });
          return;
        }
        const ws = await Workspace.findById(workspaceId);
        const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
        const role = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
        if (!ws || !role) {
          res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not a member of workspace' } });
          return;
        }
        query = { workspaceId: new mongoose.Types.ObjectId(workspaceId) };
      } else {
        const userWorkspaces = await Workspace.findByUser(req.user!.id);
        query = { workspaceId: { $in: userWorkspaces.map((w) => w._id) } };
      }

      const assets = await Asset.find(query).sort({ createdAt: -1 }).limit(100);
      res.status(200).json({
        success: true,
        data: assets,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'MEDIA_LIST_ERROR', message: err.message } });
    }
  });

  // DELETE /api/v1/media/assets/:assetId
  router.delete('/assets/:assetId', async (req: Request, res: Response): Promise<void> => {
    try {
      const assetId = Array.isArray(req.params.assetId) ? req.params.assetId[0] : req.params.assetId;
      if (!mongoose.isValidObjectId(assetId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid assetId' } });
        return;
      }

      const asset = await Asset.findById(assetId);
      if (!asset) {
        res.status(404).json({ success: false, error: { code: 'ASSET_NOT_FOUND', message: 'Asset not found' } });
        return;
      }

      const ws = await Workspace.findById(asset.workspaceId);
      const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
      const role = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
      if (!ws || !role || !can(role, 'portfolio:update')) {
        res.status(403).json({ success: false, error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Permission denied' } });
        return;
      }

      await destroyCloudinaryAsset(asset.publicId, asset.resourceType);
      await Asset.findByIdAndDelete(asset._id);

      res.status(200).json({
        success: true,
        data: { id: assetId, deleted: true },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      if (err instanceof ProviderNotConfiguredError) {
        res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
        return;
      }
      res.status(500).json({
        success: false,
        error: { code: 'MEDIA_DELETE_ERROR', message: process.env.NODE_ENV === 'production' ? 'Failed to delete asset' : err.message },
      });
    }
  });

  return router;
}
