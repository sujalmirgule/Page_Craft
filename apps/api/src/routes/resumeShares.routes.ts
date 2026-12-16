import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { ResumeShareCreateValidator } from '@pagecraft/validation';
import { Resume } from '../models/Resume.js';
import { ResumeShare, type IResumeShareDocument } from '../models/ResumeShare.js';

export function buildRedactedResumeShareSnapshot(
  resume: any,
  redaction: { hideEmail: boolean; hidePhone: boolean; hideLocation: boolean; hideWebsite: boolean }
) {
  const cloned = JSON.parse(JSON.stringify(resume.content || {}));
  if (cloned.personalInfo) {
    if (redaction.hideEmail) cloned.personalInfo.email = '';
    if (redaction.hidePhone) cloned.personalInfo.phone = '';
    if (redaction.hideLocation) cloned.personalInfo.location = '';
    if (redaction.hideWebsite) cloned.personalInfo.website = '';
  }
  return {
    title: resume.title,
    targetRole: resume.targetRole || '',
    templateId: resume.templateId,
    style: resume.style,
    sectionOrder: resume.sectionOrder,
    content: cloned,
  };
}

function serializeShare(doc: IResumeShareDocument) {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    resumeId: doc.resumeId.toString(),
    publicSlug: doc.publicSlug,
    title: doc.title,
    allowedModes: doc.allowedModes,
    redactionSettings: doc.redactionSettings,
    isActive: Boolean(doc.isActive),
    consentAcceptedAt: doc.consentAcceptedAt?.toISOString?.(),
    revokedAt: doc.revokedAt?.toISOString?.() || null,
    createdAt: doc.createdAt?.toISOString?.(),
    updatedAt: doc.updatedAt?.toISOString?.(),
  };
}

export function createResumeSharesRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/resume-shares — List owner's explicit resume sharing records
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const shares = await ResumeShare.find({ userId: req.user!.id }).sort({ updatedAt: -1 });
      res.status(200).json({
        success: true,
        data: shares.map(serializeShare),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'SHARE_LIST_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/resume-shares — Authorize public Download / Online / Embedded resume sharing with redaction
  router.post(
    '/',
    validateBody(ResumeShareCreateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { resumeId, title, publicSlug, allowedModes, redactionSettings } = req.body;
        if (!mongoose.isValidObjectId(resumeId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resumeId' } });
          return;
        }

        const resume = await Resume.findOne({ _id: resumeId, userId: req.user!.id });
        if (!resume) {
          res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Resume not found' } });
          return;
        }

        const slugBase =
          publicSlug ||
          `${(resume.title || 'resume').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'resume'}-${crypto.randomBytes(3).toString('hex')}`;

        const snapshot = buildRedactedResumeShareSnapshot(resume, redactionSettings);

        const share = await ResumeShare.findOneAndUpdate(
          { userId: req.user!.id, resumeId: resume._id },
          {
            $set: {
              publicSlug: slugBase,
              title: (title || resume.title).trim(),
              allowedModes,
              redactionSettings,
              versionSnapshot: snapshot,
              isActive: true,
              consentAcceptedAt: new Date(),
              revokedAt: undefined,
            },
          },
          { upsert: true, returnDocument: 'after' }
        );

        res.status(201).json({
          success: true,
          data: serializeShare(share),
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        if (err?.code === 11000) {
          res.status(409).json({
            success: false,
            error: { code: 'SHARE_SLUG_IN_USE', message: 'Public share slug is already taken' },
          });
          return;
        }
        res.status(500).json({ success: false, error: { code: 'SHARE_CREATE_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/resume-shares/:shareId/refresh — Update approved public snapshot from current resume version
  router.post('/:shareId/refresh', async (req: Request, res: Response): Promise<void> => {
    try {
      const shareId = String(req.params.shareId);
      if (!mongoose.isValidObjectId(shareId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid shareId' } });
        return;
      }
      const share = await ResumeShare.findOne({ _id: shareId, userId: req.user!.id });
      if (!share) {
        res.status(404).json({ success: false, error: { code: 'SHARE_NOT_FOUND', message: 'Share record not found' } });
        return;
      }
      const resume = await Resume.findOne({ _id: share.resumeId, userId: req.user!.id });
      if (!resume) {
        res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Underlying resume not found' } });
        return;
      }
      share.versionSnapshot = buildRedactedResumeShareSnapshot(resume, share.redactionSettings);
      share.markModified('versionSnapshot');
      await share.save();
      res.status(200).json({ success: true, data: serializeShare(share) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'SHARE_REFRESH_ERROR', message: err.message } });
    }
  });

  // DELETE /api/v1/resume-shares/:shareId — Immediately revoke public resume access
  router.delete('/:shareId', async (req: Request, res: Response): Promise<void> => {
    try {
      const shareId = String(req.params.shareId);
      if (!mongoose.isValidObjectId(shareId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid shareId' } });
        return;
      }
      const share = await ResumeShare.findOneAndUpdate(
        { _id: shareId, userId: req.user!.id },
        { $set: { isActive: false, revokedAt: new Date() } },
        { returnDocument: 'after' }
      );
      if (!share) {
        res.status(404).json({ success: false, error: { code: 'SHARE_NOT_FOUND', message: 'Share record not found' } });
        return;
      }
      res.status(200).json({ success: true, data: serializeShare(share) });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'SHARE_REVOKE_ERROR', message: err.message } });
    }
  });

  return router;
}
