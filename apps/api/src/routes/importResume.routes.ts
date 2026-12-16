import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { ImportReviewConfirmValidator } from '@pagecraft/validation';
import { DEFAULT_RESUME_SECTION_ORDER, getResumeTemplateById, profileToResumeContent } from '@pagecraft/schema';
import { ImportedResumeFile } from '../models/ImportedResumeFile.js';
import { ProfessionalProfile } from '../models/ProfessionalProfile.js';
import { Resume } from '../models/Resume.js';
import { ResumeVersion } from '../models/ResumeVersion.js';
import {
  parseAndExtractResumeBuffer,
  ResumeImportError,
} from '../services/resumeImport.js';
import { getOrCreateProfileForUser } from './profile.routes.js';

export function createImportResumeRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/import-resume — Owner-only import history
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const items = await ImportedResumeFile.find({ userId: req.user!.id })
        .sort({ createdAt: -1 })
        .limit(20);
      res.status(200).json({
        success: true,
        data: items.map((doc) => ({
          importId: doc._id.toString(),
          fileName: doc.fileName,
          fileType: doc.fileType,
          extractionMethod: doc.extractionMethod,
          pageCount: doc.pageCount,
          status: doc.status,
          warnings: doc.warnings,
          confidenceBySection: doc.confidenceBySection,
          createdAt: doc.createdAt?.toISOString?.(),
        })),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'IMPORT_LIST_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/import-resume/parse — Accepts { fileName, mimeType, fileBase64 } and extracts reviewable structured data
  router.post('/parse', async (req: Request, res: Response): Promise<void> => {
    try {
      const fileName = String(req.body?.fileName || '').trim();
      const mimeType = String(req.body?.mimeType || '').trim();
      const fileBase64 = String(req.body?.fileBase64 || '').trim();

      if (!fileName || !fileBase64) {
        res.status(400).json({
          success: false,
          error: { code: 'MISSING_UPLOAD_PAYLOAD', message: 'fileName and base64 file content are required.' },
        });
        return;
      }

      const normalizedB64 = fileBase64.replace(/^data:[^;]+;base64,/, '');
      const buffer = Buffer.from(normalizedB64, 'base64');

      const parsed = await parseAndExtractResumeBuffer({ buffer, fileName, mimeType });

      const importedDoc = await ImportedResumeFile.create({
        userId: req.user!.id,
        fileName: fileName.slice(0, 200),
        mimeType: mimeType || (parsed.fileType === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
        fileType: parsed.fileType,
        byteSize: buffer.byteLength,
        sha256Hash: parsed.sha256Hash,
        extractionMethod: parsed.extractionMethod,
        pageCount: parsed.pageCount,
        warnings: parsed.warnings,
        extractedTextPreview: parsed.extractedText.slice(0, 4000),
        confidenceBySection: parsed.confidenceBySection,
        extractedData: parsed.extractedData,
        status: 'pending_review',
      });

      res.status(201).json({
        success: true,
        data: {
          importId: importedDoc._id.toString(),
          fileName: importedDoc.fileName,
          fileType: importedDoc.fileType,
          extractionMethod: importedDoc.extractionMethod,
          pageCount: importedDoc.pageCount,
          warnings: importedDoc.warnings,
          extractedTextPreview: importedDoc.extractedTextPreview,
          confidenceBySection: importedDoc.confidenceBySection,
          extractedData: importedDoc.extractedData,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      if (err instanceof ResumeImportError) {
        res.status(err.statusCode).json({
          success: false,
          error: { code: err.code, message: err.message },
        });
        return;
      }
      res.status(500).json({
        success: false,
        error: {
          code: 'RESUME_IMPORT_FAILED',
          message: process.env.NODE_ENV === 'production' ? 'Unable to parse resume document.' : err.message,
        },
      });
    }
  });

  // POST /api/v1/import-resume/:importId/confirm — User reviews/edits extracted fields before persisting to Profile/Resume
  router.post(
    '/:importId/confirm',
    validateBody(ImportReviewConfirmValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const importId = String(req.params.importId);
        if (!mongoose.isValidObjectId(importId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid importId' } });
          return;
        }

        const importDoc = await ImportedResumeFile.findOne({ _id: importId, userId: req.user!.id });
        if (!importDoc) {
          res.status(404).json({ success: false, error: { code: 'IMPORT_NOT_FOUND', message: 'Import session not found' } });
          return;
        }

        const { target, mergeStrategy, resumeTitle, resumeTemplateId, reviewedData } = req.body;
        const now = new Date().toISOString();
        const provenance =
          importDoc.extractionMethod === 'scanned_ocr'
            ? ('import_ocr' as const)
            : importDoc.fileType === 'docx'
              ? ('import_docx' as const)
              : ('import_pdf' as const);

        let profile = await getOrCreateProfileForUser(req.user!.id);

        if (target === 'profile' || target === 'both') {
          if (reviewedData.personalInfo) {
            profile.personalInfo = {
              fullName: reviewedData.personalInfo.fullName || profile.personalInfo.fullName,
              email: reviewedData.personalInfo.email || profile.personalInfo.email,
              phone: reviewedData.personalInfo.phone || profile.personalInfo.phone,
              location: reviewedData.personalInfo.location || profile.personalInfo.location,
              website: reviewedData.personalInfo.website || profile.personalInfo.website,
              avatarUrl: profile.personalInfo.avatarUrl || '',
            };
          }
          if (reviewedData.headline) profile.headline = reviewedData.headline;
          if (reviewedData.summary) profile.summary = reviewedData.summary;

          const tagNew = (arr: any[]) =>
            arr.map((item, idx) => ({
              ...item,
              id: item.id || `imp-${crypto.randomUUID().slice(0, 8)}`,
              order: idx,
              provenance,
              sourceFileId: importDoc._id.toString(),
              createdAt: now,
              updatedAt: now,
            }));

          if (mergeStrategy === 'replace') {
            profile.workExperience = tagNew(reviewedData.workExperience || []);
            profile.education = tagNew(reviewedData.education || []);
            profile.skills = tagNew(reviewedData.skills || []);
            profile.projects = tagNew(reviewedData.projects || []);
            profile.certifications = tagNew(reviewedData.certifications || []);
            profile.achievements = tagNew(reviewedData.achievements || []);
            profile.languages = (reviewedData.languages || []).map((l: any, idx: number) => ({
              ...l,
              id: l.id || `lang-${crypto.randomUUID().slice(0, 8)}`,
              order: idx,
            }));
            profile.socialLinks = (reviewedData.socialLinks || []).map((s: any, idx: number) => ({
              ...s,
              id: s.id || `soc-${crypto.randomUUID().slice(0, 8)}`,
              order: idx,
            }));
          } else {
            profile.workExperience = [...(profile.workExperience || []), ...tagNew(reviewedData.workExperience || [])].map((x, i) => ({ ...x, order: i }));
            profile.education = [...(profile.education || []), ...tagNew(reviewedData.education || [])].map((x, i) => ({ ...x, order: i }));
            const existingSkillNames = new Set((profile.skills || []).map((s) => s.name.toLowerCase()));
            const newSkills = (reviewedData.skills || []).filter((s: any) => s.name && !existingSkillNames.has(s.name.toLowerCase()));
            profile.skills = [...(profile.skills || []), ...tagNew(newSkills)].map((x, i) => ({ ...x, order: i }));
            profile.projects = [...(profile.projects || []), ...tagNew(reviewedData.projects || [])].map((x, i) => ({ ...x, order: i }));
            profile.certifications = [...(profile.certifications || []), ...tagNew(reviewedData.certifications || [])].map((x, i) => ({ ...x, order: i }));
            profile.achievements = [...(profile.achievements || []), ...tagNew(reviewedData.achievements || [])].map((x, i) => ({ ...x, order: i }));
            if (reviewedData.socialLinks?.length) {
              const existingUrls = new Set((profile.socialLinks || []).map((s) => s.url));
              const addSocials = reviewedData.socialLinks
                .filter((s: any) => s.url && !existingUrls.has(s.url))
                .map((s: any, idx: number) => ({ ...s, id: `soc-${crypto.randomUUID().slice(0, 8)}`, order: idx }));
              profile.socialLinks = [...(profile.socialLinks || []), ...addSocials].map((x, i) => ({ ...x, order: i }));
            }
          }

          profile.importedSources = [
            {
              id: importDoc._id.toString(),
              fileName: importDoc.fileName,
              fileType: importDoc.fileType,
              extractionMethod: importDoc.extractionMethod,
              importedAt: now,
              status: 'applied',
              extractedFieldsCount:
                (reviewedData.workExperience?.length || 0) +
                (reviewedData.education?.length || 0) +
                (reviewedData.skills?.length || 0) +
                (reviewedData.projects?.length || 0),
            },
            ...(profile.importedSources || []).slice(0, 14),
          ];

          profile.markModified('personalInfo');
          profile.markModified('workExperience');
          profile.markModified('education');
          profile.markModified('skills');
          profile.markModified('projects');
          profile.markModified('certifications');
          profile.markModified('achievements');
          profile.markModified('socialLinks');
          profile.markModified('importedSources');
          await profile.save();
        }

        let createdResume: any = null;
        if (target === 'resume' || target === 'both') {
          const tpl = getResumeTemplateById(resumeTemplateId || 'modern-olive-editorial');
          const content = profileToResumeContent({
            personalInfo: reviewedData.personalInfo,
            headline: reviewedData.headline,
            summary: reviewedData.summary,
            workExperience: reviewedData.workExperience,
            education: reviewedData.education,
            skills: reviewedData.skills,
            projects: reviewedData.projects,
            certifications: reviewedData.certifications,
            achievements: reviewedData.achievements,
            languages: reviewedData.languages,
            socialLinks: reviewedData.socialLinks,
          } as any);

          createdResume = await Resume.create({
            userId: req.user!.id,
            title: resumeTitle || `${reviewedData.personalInfo?.fullName || 'Imported'} Resume`,
            targetRole: reviewedData.headline || '',
            templateId: tpl.id,
            style: tpl.defaultStyle,
            sectionOrder: DEFAULT_RESUME_SECTION_ORDER,
            content,
            isPrivate: true,
            syncStatus: {
              linkedToProfile: target === 'both',
              lastSyncedAt: now,
              customizedFields: [],
              pendingConflicts: [],
            },
          });

          await ResumeVersion.create({
            resumeId: createdResume._id,
            userId: req.user!.id,
            versionNumber: 1,
            label: `Imported from ${importDoc.fileName}`,
            templateId: tpl.id,
            style: tpl.defaultStyle,
            sectionOrder: DEFAULT_RESUME_SECTION_ORDER,
            content,
          });
        }

        importDoc.status = 'applied';
        importDoc.appliedAt = new Date();
        await importDoc.save();

        res.status(200).json({
          success: true,
          data: {
            importId: importDoc._id.toString(),
            profileId: profile._id.toString(),
            createdResumeId: createdResume ? createdResume._id.toString() : null,
          },
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'IMPORT_CONFIRM_ERROR', message: err.message } });
      }
    }
  );

  // DELETE /api/v1/import-resume/:importId — Discard pending import
  router.delete('/:importId', async (req: Request, res: Response): Promise<void> => {
    try {
      const importId = String(req.params.importId);
      if (!mongoose.isValidObjectId(importId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid importId' } });
        return;
      }
      await ImportedResumeFile.deleteOne({ _id: importId, userId: req.user!.id });
      res.status(200).json({ success: true, data: { deleted: true } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'IMPORT_DELETE_ERROR', message: err.message } });
    }
  });

  return router;
}
