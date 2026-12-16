import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { aiRateLimiter } from '../auth/rate-limiter.js';
import {
  ResumeCreateValidator,
  ResumeTailorValidator,
  ResumeUpdateValidator,
} from '@pagecraft/validation';
import {
  DEFAULT_RESUME_SECTION_ORDER,
  RESUME_TEMPLATES,
  createStarterResumeContent,
  getResumeTemplateById,
  profileToResumeContent,
} from '@pagecraft/schema';
import { Resume, type IResumeDocument } from '../models/Resume.js';
import { ResumeVersion } from '../models/ResumeVersion.js';
import { ImportedResumeFile } from '../models/ImportedResumeFile.js';
import { ShowcaseEntry } from '../models/ShowcaseEntry.js';
import { ResumeShare } from '../models/ResumeShare.js';
import { JobRecord } from '../models/JobRecord.js';
import { User } from '../models/User.js';
import { getOrCreateProfileForUser } from './profile.routes.js';
import { generateResumePdfBuffer } from '../services/resumePdf.js';
import { dispatchBackgroundJob, QUEUE_NAMES } from '../services/queue.js';
import { tailorResumeToJobDescription } from '../services/resumeAi.js';
import { getPlanEntitlements, ProviderNotConfiguredError } from '../services/entitlements.js';
import { AiUpstreamError } from '../services/ai.js';

function serializeResume(r: IResumeDocument) {
  const raw: any = typeof r.toObject === 'function' ? r.toObject() : r;
  return {
    id: r._id.toString(),
    userId: r.userId.toString(),
    title: raw.title,
    targetRole: raw.targetRole || '',
    templateId: raw.templateId,
    style: raw.style,
    sectionOrder: raw.sectionOrder || [],
    content: raw.content,
    isPrivate: raw.isPrivate !== false,
    syncStatus: raw.syncStatus || { linkedToProfile: true, customizedFields: [], pendingConflicts: [] },
    createdAt: r.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: r.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
}

export function createResumesRouter(jwtAccessSecret: string): Router {
  const router = Router();

  // Public template catalog metadata (no user PII)
  router.get('/templates', (_req: Request, res: Response): void => {
    res.status(200).json({
      success: true,
      data: RESUME_TEMPLATES,
      meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
    });
  });

  // All Resume CRUD, versioning, tailoring & export routes require authenticated owner
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/resumes — List current user's private resumes
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const resumes = await Resume.find({ userId: req.user!.id }).sort({ updatedAt: -1 });
      res.status(200).json({
        success: true,
        data: resumes.map(serializeResume),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'RESUME_LIST_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/resumes — Create independent Resume (optionally seeded from Profile or Import)
  router.post(
    '/',
    validateBody(ResumeCreateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        if (mongoose.connection.readyState !== 1) {
          res.status(503).json({
            success: false,
            error: {
              code: 'DATABASE_UNAVAILABLE',
              message: 'Database connection is unavailable. Cannot create resume right now.',
            },
          });
          return;
        }

        const { title, targetRole, templateId, seedFromProfile, importId } = req.body;
        const matchedTpl = RESUME_TEMPLATES.find((t) => t.id === templateId);
        if (!matchedTpl) {
          res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_TEMPLATE',
              message: `Unknown resume template '${String(templateId)}'. Select one of the ${RESUME_TEMPLATES.length} official templates.`,
            },
          });
          return;
        }
        const tpl = getResumeTemplateById(matchedTpl.id);

        let content;
        if (importId && mongoose.isValidObjectId(importId)) {
          const imp = await ImportedResumeFile.findOne({ _id: importId, userId: req.user!.id });
          if (imp) {
            content = profileToResumeContent(imp.extractedData as any);
          }
        }
        if (!content && seedFromProfile) {
          try {
            const profile = await getOrCreateProfileForUser(req.user!.id);
            const rawProfile = profile.toObject() as any;
            content = profileToResumeContent(rawProfile);
            // Fall back safely to authenticated user display name/email if stored profile fields are empty
            if (!content.personalInfo.fullName || content.personalInfo.fullName === 'Your Full Name') {
              content.personalInfo.fullName = req.user!.name || 'Your Full Name';
            }
            if (!content.personalInfo.email && req.user!.email) {
              content.personalInfo.email = req.user!.email;
            }
          } catch (profileErr: any) {
            res.status(500).json({
              success: false,
              error: {
                code: 'PROFILE_LOAD_ERROR',
                message: 'Could not load your Professional Profile to seed this resume. Try unchecking profile seeding or retrying.',
              },
            });
            return;
          }
        }
        if (!content) {
          content = createStarterResumeContent(req.user!.name, req.user!.email);
        }

        const resume = await Resume.create({
          userId: req.user!.id,
          title: title.trim(),
          targetRole: typeof targetRole === 'string' ? targetRole.trim() : '',
          templateId: tpl.id,
          style: { ...tpl.defaultStyle, templateId: tpl.id },
          sectionOrder: DEFAULT_RESUME_SECTION_ORDER.map((s) => ({ ...s })),
          content,
          isPrivate: true,
          syncStatus: {
            linkedToProfile: Boolean(seedFromProfile && !importId),
            lastSyncedAt: seedFromProfile ? new Date().toISOString() : undefined,
            customizedFields: [],
            pendingConflicts: [],
          },
        });

        await ResumeVersion.create({
          resumeId: resume._id,
          userId: req.user!.id,
          versionNumber: 1,
          label: 'Initial Version',
          templateId: resume.templateId,
          style: resume.style,
          sectionOrder: resume.sectionOrder,
          content: resume.content,
        });

        res.status(201).json({
          success: true,
          data: serializeResume(resume),
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        if (err?.name === 'ValidationError' || err?.name === 'CastError') {
          res.status(400).json({
            success: false,
            error: { code: 'VALIDATION_ERROR', message: err.message },
          });
          return;
        }
        res.status(500).json({
          success: false,
          error: {
            code: 'RESUME_CREATE_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to save resume to database' : err.message,
          },
        });
      }
    }
  );

  // GET /api/v1/resumes/:resumeId — Owner-only detail + recent versions
  router.get('/:resumeId', async (req: Request, res: Response): Promise<void> => {
    try {
      const resumeId = String(req.params.resumeId);
      if (!mongoose.isValidObjectId(resumeId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resumeId' } });
        return;
      }
      const resume = await Resume.findOne({ _id: resumeId, userId: req.user!.id });
      if (!resume) {
        res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Resume not found' } });
        return;
      }
      const versions = await ResumeVersion.find({ resumeId: resume._id })
        .sort({ versionNumber: -1 })
        .limit(15)
        .select('_id versionNumber label templateId createdAt');

      res.status(200).json({
        success: true,
        data: {
          resume: serializeResume(resume),
          versions: versions.map((v) => ({
            id: v._id.toString(),
            versionNumber: v.versionNumber,
            label: v.label || `Version ${v.versionNumber}`,
            templateId: v.templateId,
            createdAt: v.createdAt.toISOString(),
          })),
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'RESUME_GET_ERROR', message: err.message } });
    }
  });

  // PATCH /api/v1/resumes/:resumeId — Non-destructive template switching, autosave, section reorder & content update
  router.patch(
    '/:resumeId',
    validateBody(ResumeUpdateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const resumeId = String(req.params.resumeId);
        if (!mongoose.isValidObjectId(resumeId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resumeId' } });
          return;
        }
        const resume = await Resume.findOne({ _id: resumeId, userId: req.user!.id });
        if (!resume) {
          res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Resume not found' } });
          return;
        }

        const {
          title,
          targetRole,
          templateId,
          style,
          sectionOrder,
          content,
          customizedFields,
          createSnapshotLabel,
        } = req.body;

        if (title !== undefined) resume.title = title;
        if (targetRole !== undefined) resume.targetRole = targetRole;
        if (templateId) {
          const tpl = getResumeTemplateById(templateId);
          resume.templateId = tpl.id;
          resume.style = {
            ...tpl.defaultStyle,
            ...(resume.style || {}),
            templateId: tpl.id,
            ...(style || {}),
            layoutMode: style?.layoutMode || tpl.layoutMode,
          };
          resume.markModified('style');
        } else if (style) {
          resume.style = { ...resume.style, ...style };
          resume.markModified('style');
        }

        if (Array.isArray(sectionOrder)) {
          resume.sectionOrder = sectionOrder.map((s: any, idx: number) => ({ ...s, order: idx }));
          resume.markModified('sectionOrder');
        }

        if (content) {
          resume.content = {
            ...resume.content,
            ...content,
            personalInfo: {
              ...(resume.content?.personalInfo || {}),
              ...(content.personalInfo || {}),
            },
          };
          resume.markModified('content');
        }

        if (Array.isArray(customizedFields)) {
          const mergedCustom = Array.from(
            new Set([...(resume.syncStatus?.customizedFields || []), ...customizedFields])
          );
          resume.syncStatus = {
            ...(resume.syncStatus || { linkedToProfile: true, pendingConflicts: [] }),
            customizedFields: mergedCustom,
          };
          resume.markModified('syncStatus');
        }

        await resume.save();

        if (createSnapshotLabel) {
          const latestVer = await ResumeVersion.findOne({ resumeId: resume._id }).sort({ versionNumber: -1 });
          await ResumeVersion.create({
            resumeId: resume._id,
            userId: req.user!.id,
            versionNumber: (latestVer?.versionNumber ?? 0) + 1,
            label: createSnapshotLabel,
            templateId: resume.templateId,
            style: resume.style,
            sectionOrder: resume.sectionOrder,
            content: resume.content,
          });
        }

        res.status(200).json({
          success: true,
          data: serializeResume(resume),
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'RESUME_UPDATE_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/resumes/:resumeId/duplicate — Independent clone for distinct job roles
  router.post('/:resumeId/duplicate', async (req: Request, res: Response): Promise<void> => {
    try {
      const resumeId = String(req.params.resumeId);
      if (!mongoose.isValidObjectId(resumeId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resumeId' } });
        return;
      }
      const source = await Resume.findOne({ _id: resumeId, userId: req.user!.id });
      if (!source) {
        res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Resume not found' } });
        return;
      }

      const clone = await Resume.create({
        userId: req.user!.id,
        title: (req.body?.title && String(req.body.title).trim()) || `${source.title} (Copy)`,
        targetRole: req.body?.targetRole !== undefined ? String(req.body.targetRole) : source.targetRole,
        templateId: source.templateId,
        style: JSON.parse(JSON.stringify(source.style)),
        sectionOrder: JSON.parse(JSON.stringify(source.sectionOrder)),
        content: JSON.parse(JSON.stringify(source.content)),
        isPrivate: true,
        syncStatus: {
          linkedToProfile: true,
          customizedFields: [],
          pendingConflicts: [],
        },
      });

      await ResumeVersion.create({
        resumeId: clone._id,
        userId: req.user!.id,
        versionNumber: 1,
        label: `Duplicated from "${source.title}"`,
        templateId: clone.templateId,
        style: clone.style,
        sectionOrder: clone.sectionOrder,
        content: clone.content,
      });

      res.status(201).json({
        success: true,
        data: serializeResume(clone),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'RESUME_DUPLICATE_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/resumes/:resumeId/versions/:versionId/restore — Restore version snapshot non-destructively
  router.post('/:resumeId/versions/:versionId/restore', async (req: Request, res: Response): Promise<void> => {
    try {
      const { resumeId, versionId } = req.params;
      if (!mongoose.isValidObjectId(resumeId) || !mongoose.isValidObjectId(versionId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid ID' } });
        return;
      }
      const resume = await Resume.findOne({ _id: resumeId, userId: req.user!.id });
      const version = await ResumeVersion.findOne({ _id: versionId, resumeId, userId: req.user!.id });
      if (!resume || !version) {
        res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Resume or version not found' } });
        return;
      }

      const latest = await ResumeVersion.findOne({ resumeId: resume._id }).sort({ versionNumber: -1 });
      await ResumeVersion.create({
        resumeId: resume._id,
        userId: req.user!.id,
        versionNumber: (latest?.versionNumber ?? 0) + 1,
        label: `Before restoring v${version.versionNumber}`,
        templateId: resume.templateId,
        style: resume.style,
        sectionOrder: resume.sectionOrder,
        content: resume.content,
      });

      resume.templateId = version.templateId;
      resume.style = version.style;
      resume.sectionOrder = version.sectionOrder;
      resume.content = version.content;
      resume.markModified('style');
      resume.markModified('sectionOrder');
      resume.markModified('content');
      await resume.save();

      res.status(200).json({
        success: true,
        data: serializeResume(resume),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'RESUME_RESTORE_ERROR', message: err.message } });
    }
  });

  // DELETE /api/v1/resumes/:resumeId — Delete resume + versions + withdraw any public Showcase copy
  router.delete('/:resumeId', async (req: Request, res: Response): Promise<void> => {
    try {
      const resumeId = String(req.params.resumeId);
      if (!mongoose.isValidObjectId(resumeId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resumeId' } });
        return;
      }
      const deleted = await Resume.findOneAndDelete({ _id: resumeId, userId: req.user!.id });
      if (!deleted) {
        res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Resume not found' } });
        return;
      }
      await Promise.all([
        ResumeVersion.deleteMany({ resumeId }),
        ShowcaseEntry.deleteMany({ resumeId }),
        ResumeShare.updateMany({ resumeId }, { $set: { isActive: false, revokedAt: new Date() } }),
      ]);
      res.status(200).json({ success: true, data: { deleted: true } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'RESUME_DELETE_ERROR', message: err.message } });
    }
  });

  // GET /api/v1/resumes/:resumeId/export/pdf & /export/ats-pdf — Selectable-text validated PDF generation
  const handlePdfDownload = async (req: Request, res: Response, atsMode: boolean): Promise<void> => {
    try {
      const resumeId = String(req.params.resumeId);
      if (!mongoose.isValidObjectId(resumeId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resumeId' } });
        return;
      }
      const resume = await Resume.findOne({ _id: resumeId, userId: req.user!.id });
      if (!resume) {
        res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Resume not found' } });
        return;
      }

      const plain = serializeResume(resume);
      const { buffer, inspection } = await generateResumePdfBuffer(plain as any, { atsMode });
      const safeFile = (plain.title || 'resume').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'resume';
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Pdf-Page-Count', String(inspection.pageCount));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFile}${atsMode ? '-ats' : ''}.pdf"`
      );
      res.status(200).send(buffer);
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: {
          code: 'RESUME_PDF_ERROR',
          message: err?.message || 'Failed to generate validated PDF resume.',
        },
      });
    }
  };

  router.get('/:resumeId/export/pdf', (req, res) => void handlePdfDownload(req, res, false));
  router.get('/:resumeId/export/ats-pdf', (req, res) => void handlePdfDownload(req, res, true));

  // POST /api/v1/resumes/:resumeId/export/job — Durable JobRecord async export dispatch + synchronous validation fallback
  router.post('/:resumeId/export/job', async (req: Request, res: Response): Promise<void> => {
    try {
      const resumeId = String(req.params.resumeId);
      if (!mongoose.isValidObjectId(resumeId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resumeId' } });
        return;
      }
      const resume = await Resume.findOne({ _id: resumeId, userId: req.user!.id });
      if (!resume) {
        res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Resume not found' } });
        return;
      }
      const atsMode = Boolean(req.body?.atsMode);
      const dispatch = await dispatchBackgroundJob(QUEUE_NAMES.RESUME_PDF, 'generate-resume-pdf', {
        resumeId,
        userId: req.user!.id,
        atsMode,
      });

      const jobRecord = await JobRecord.create({
        userId: req.user!.id,
        resumeId: resume._id,
        queueName: QUEUE_NAMES.RESUME_PDF,
        bullJobId: dispatch.bullJobId,
        status: dispatch.queued ? 'queued' : 'processing',
        attempts: 1,
        maxAttempts: 3,
      });

      if (!dispatch.queued) {
        try {
          const { buffer, inspection } = await generateResumePdfBuffer(serializeResume(resume) as any, {
            atsMode,
          });
          jobRecord.status = 'completed';
          jobRecord.result = {
            pageCount: inspection.pageCount,
            bytes: buffer.byteLength,
            downloadPath: `/api/v1/resumes/${resumeId}/export/${atsMode ? 'ats-pdf' : 'pdf'}`,
            workerMode: 'serverless-direct-fallback',
          };
          await jobRecord.save();
        } catch (pdfErr: any) {
          jobRecord.status = 'failed';
          jobRecord.errorMessage = pdfErr?.message || 'PDF validation failed';
          await jobRecord.save();
        }
      }

      res.status(202).json({
        success: true,
        data: {
          jobId: jobRecord._id.toString(),
          status: jobRecord.status,
          result: jobRecord.result,
          errorMessage: jobRecord.errorMessage,
          queuedToWorker: dispatch.queued,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'RESUME_JOB_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/resumes/:resumeId/ai-tailor — Job-description AI tailoring (never auto-applies without review)
  router.post(
    '/:resumeId/ai-tailor',
    aiRateLimiter,
    validateBody(ResumeTailorValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const resumeId = String(req.params.resumeId);
        if (!mongoose.isValidObjectId(resumeId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resumeId' } });
          return;
        }
        const resume = await Resume.findOne({ _id: resumeId, userId: req.user!.id });
        if (!resume) {
          res.status(404).json({ success: false, error: { code: 'RESUME_NOT_FOUND', message: 'Resume not found' } });
          return;
        }

        const user = await User.findById(req.user!.id);
        const entitlements = getPlanEntitlements(user?.plan || 'free');
        const used = user?.aiRequestsThisMonth ?? 0;
        if (used >= entitlements.aiRequestsPerMonth) {
          res.status(402).json({
            success: false,
            error: {
              code: 'AI_QUOTA_EXCEEDED',
              message: `Monthly AI quota reached (${used}/${entitlements.aiRequestsPerMonth}).`,
            },
          });
          return;
        }

        const suggestion = await tailorResumeToJobDescription({
          content: resume.content,
          jobDescription: req.body.jobDescription,
          targetRole: req.body.targetRole || resume.targetRole,
        });

        await User.findByIdAndUpdate(req.user!.id, { $inc: { aiRequestsThisMonth: 1 } });

        res.status(200).json({
          success: true,
          data: suggestion,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        if (err instanceof ProviderNotConfiguredError) {
          res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
          return;
        }
        if (err instanceof AiUpstreamError) {
          res.status(err.status).json({ success: false, error: { code: err.code, message: err.message } });
          return;
        }
        res.status(500).json({ success: false, error: { code: 'AI_TAILOR_ERROR', message: err.message } });
      }
    }
  );

  return router;
}
