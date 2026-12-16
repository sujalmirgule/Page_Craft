import crypto from 'node:crypto';
import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import {
  ProfessionalProfileUpdateValidator,
  ProfileAchievementEntryValidator,
  ProfileCertificationEntryValidator,
  ProfileEducationEntryValidator,
  ProfileExperienceEntryValidator,
  ProfileLanguageEntryValidator,
  ProfileProjectEntryValidator,
  ProfileSkillEntryValidator,
  ProfileSocialLinkValidator,
} from '@pagecraft/validation';
import { computeProfileCompleteness } from '@pagecraft/schema';
import { ProfessionalProfile, type IProfessionalProfileDocument } from '../models/ProfessionalProfile.js';
import { User } from '../models/User.js';

const ENTRY_VALIDATORS: Record<string, any> = {
  workExperience: ProfileExperienceEntryValidator,
  education: ProfileEducationEntryValidator,
  skills: ProfileSkillEntryValidator,
  projects: ProfileProjectEntryValidator,
  certifications: ProfileCertificationEntryValidator,
  achievements: ProfileAchievementEntryValidator,
  languages: ProfileLanguageEntryValidator,
  socialLinks: ProfileSocialLinkValidator,
};

function serializeProfile(profile: IProfessionalProfileDocument) {
  const obj: any = profile.toObject();
  const completeness = computeProfileCompleteness(obj);
  return {
    id: profile._id.toString(),
    userId: profile.userId.toString(),
    personalInfo: obj.personalInfo || {},
    headline: obj.headline || '',
    summary: obj.summary || '',
    workExperience: obj.workExperience || [],
    education: obj.education || [],
    skills: obj.skills || [],
    projects: obj.projects || [],
    certifications: obj.certifications || [],
    achievements: obj.achievements || [],
    languages: obj.languages || [],
    socialLinks: obj.socialLinks || [],
    contactInfo: obj.contactInfo || {},
    importedSources: obj.importedSources || [],
    fieldProvenance: obj.fieldProvenance || {},
    completenessScore: completeness.score,
    missingRecommendedFields: completeness.missing,
    createdAt: profile.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: profile.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
}

export async function getOrCreateProfileForUser(userId: string): Promise<IProfessionalProfileDocument> {
  let profile = await ProfessionalProfile.findOne({ userId });
  if (profile) return profile;

  const user = await User.findById(userId);
  profile = new ProfessionalProfile({
    userId,
    personalInfo: {
      fullName: user?.name || '',
      email: user?.email || '',
      phone: '',
      location: '',
      website: '',
      avatarUrl: user?.avatarUrl || '',
    },
    headline: '',
    summary: '',
    contactInfo: {
      email: user?.email || '',
    },
  });
  await profile.save();
  return profile;
}

export function createProfileRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/profile — Authenticated user's private Professional Profile
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const profile = await getOrCreateProfileForUser(req.user!.id);
      res.status(200).json({
        success: true,
        data: serializeProfile(profile),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'PROFILE_FETCH_ERROR', message: err.message } });
    }
  });

  // PUT /api/v1/profile — Update structured profile sections with validation & provenance
  router.put(
    '/',
    validateBody(ProfessionalProfileUpdateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const profile = await getOrCreateProfileForUser(req.user!.id);
        const now = new Date().toISOString();
        const body = req.body;

        if (body.personalInfo) {
          profile.personalInfo = { ...profile.personalInfo, ...body.personalInfo };
          profile.markModified('personalInfo');
        }
        if (body.headline !== undefined) profile.headline = body.headline;
        if (body.summary !== undefined) profile.summary = body.summary;
        if (body.contactInfo) {
          profile.contactInfo = { ...profile.contactInfo, ...body.contactInfo };
          profile.markModified('contactInfo');
        }

        const normalizeEntries = (list: any[], existing: any[]) => {
          const existingMap = new Map(existing.map((item) => [item.id, item]));
          return list.map((item, idx) => {
            const id = item.id || crypto.randomUUID();
            const prev = existingMap.get(id);
            return {
              ...item,
              id,
              order: idx,
              provenance: prev?.provenance || 'manual',
              createdAt: prev?.createdAt || now,
              updatedAt: now,
            };
          });
        };

        for (const section of Object.keys(ENTRY_VALIDATORS)) {
          if (Array.isArray(body[section])) {
            (profile as any)[section] = normalizeEntries(body[section], (profile as any)[section] || []);
            profile.markModified(section);
          }
        }

        await profile.save();
        res.status(200).json({
          success: true,
          data: serializeProfile(profile),
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'PROFILE_UPDATE_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/profile/entries/:section — Add repeatable structured entry
  router.post('/entries/:section', async (req: Request, res: Response): Promise<void> => {
    try {
      const section = String(req.params.section);
      const schema = ENTRY_VALIDATORS[section];
      if (!schema) {
        res.status(400).json({ success: false, error: { code: 'INVALID_SECTION', message: `Unknown section ${section}` } });
        return;
      }

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message || 'Invalid entry', details: parsed.error.errors },
        });
        return;
      }

      const profile = await getOrCreateProfileForUser(req.user!.id);
      const list = Array.isArray((profile as any)[section]) ? [...(profile as any)[section]] : [];
      const now = new Date().toISOString();
      const entry = {
        ...parsed.data,
        id: parsed.data.id || `${section.slice(0, 4)}-${crypto.randomUUID().slice(0, 8)}`,
        order: list.length,
        provenance: 'manual',
        createdAt: now,
        updatedAt: now,
      };
      list.push(entry);
      (profile as any)[section] = list;
      profile.markModified(section);
      await profile.save();

      res.status(201).json({
        success: true,
        data: { entry, profile: serializeProfile(profile) },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ENTRY_ADD_ERROR', message: err.message } });
    }
  });

  // PATCH /api/v1/profile/entries/:section/:entryId — Edit repeatable entry
  router.patch('/entries/:section/:entryId', async (req: Request, res: Response): Promise<void> => {
    try {
      const section = String(req.params.section);
      const entryId = String(req.params.entryId);
      const schema = ENTRY_VALIDATORS[section];
      if (!schema) {
        res.status(400).json({ success: false, error: { code: 'INVALID_SECTION', message: `Unknown section ${section}` } });
        return;
      }

      const profile = await getOrCreateProfileForUser(req.user!.id);
      const list = Array.isArray((profile as any)[section]) ? [...(profile as any)[section]] : [];
      const idx = list.findIndex((item) => item.id === entryId);
      if (idx === -1) {
        res.status(404).json({ success: false, error: { code: 'ENTRY_NOT_FOUND', message: 'Profile entry not found' } });
        return;
      }

      const merged = { ...list[idx], ...req.body, id: entryId };
      const parsed = schema.safeParse(merged);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: parsed.error.errors[0]?.message || 'Invalid entry' },
        });
        return;
      }

      list[idx] = {
        ...list[idx],
        ...parsed.data,
        id: entryId,
        updatedAt: new Date().toISOString(),
      };
      (profile as any)[section] = list;
      profile.markModified(section);
      await profile.save();

      res.status(200).json({
        success: true,
        data: { entry: list[idx], profile: serializeProfile(profile) },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ENTRY_UPDATE_ERROR', message: err.message } });
    }
  });

  // DELETE /api/v1/profile/entries/:section/:entryId — Remove repeatable entry
  router.delete('/entries/:section/:entryId', async (req: Request, res: Response): Promise<void> => {
    try {
      const section = String(req.params.section);
      const entryId = String(req.params.entryId);
      if (!ENTRY_VALIDATORS[section]) {
        res.status(400).json({ success: false, error: { code: 'INVALID_SECTION', message: `Unknown section ${section}` } });
        return;
      }

      const profile = await getOrCreateProfileForUser(req.user!.id);
      const list = Array.isArray((profile as any)[section]) ? [...(profile as any)[section]] : [];
      const filtered = list
        .filter((item) => item.id !== entryId)
        .map((item, idx) => ({ ...item, order: idx }));

      (profile as any)[section] = filtered;
      profile.markModified(section);
      await profile.save();

      res.status(200).json({
        success: true,
        data: serializeProfile(profile),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ENTRY_DELETE_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/profile/entries/:section/reorder — Reorder entries
  router.post('/entries/:section/reorder', async (req: Request, res: Response): Promise<void> => {
    try {
      const section = String(req.params.section);
      const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
      if (!ENTRY_VALIDATORS[section] || ids.length === 0) {
        res.status(400).json({ success: false, error: { code: 'INVALID_REORDER', message: 'Invalid section or ids' } });
        return;
      }

      const profile = await getOrCreateProfileForUser(req.user!.id);
      const list = Array.isArray((profile as any)[section]) ? [...(profile as any)[section]] : [];
      const byId = new Map(list.map((i) => [i.id, i]));
      const reordered: any[] = [];
      for (const id of ids) {
        if (byId.has(id)) {
          reordered.push(byId.get(id));
          byId.delete(id);
        }
      }
      for (const rem of byId.values()) reordered.push(rem);

      (profile as any)[section] = reordered.map((item, idx) => ({ ...item, order: idx }));
      profile.markModified(section);
      await profile.save();

      res.status(200).json({
        success: true,
        data: serializeProfile(profile),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ENTRY_REORDER_ERROR', message: err.message } });
    }
  });

  return router;
}
