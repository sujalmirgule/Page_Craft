import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { OnboardingStateUpdateValidator } from '@pagecraft/validation';
import { computeProfileCompleteness } from '@pagecraft/schema';
import { User } from '../models/User.js';
import { ProfessionalProfile } from '../models/ProfessionalProfile.js';

export function createOnboardingRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/onboarding/status — Fetch persisted onboarding progress & profile completeness
  router.get('/status', async (req: Request, res: Response): Promise<void> => {
    try {
      const user = await User.findById(req.user!.id);
      if (!user) {
        res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
        return;
      }

      const profile = await ProfessionalProfile.findOne({ userId: user._id });
      const completeness = computeProfileCompleteness((profile?.toObject() || {}) as any);

      res.status(200).json({
        success: true,
        data: {
          onboardingCompleted: Boolean(user.onboardingCompleted),
          onboardingDismissed: Boolean(user.onboardingDismissed),
          onboardingStep: user.onboardingStep ?? 1,
          onboardingData: user.onboardingData ?? {},
          preferredLanguage: user.preferredLanguage ?? 'auto',
          profileCompleteness: completeness,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ONBOARDING_STATUS_ERROR', message: err.message } });
    }
  });

  // PATCH /api/v1/onboarding — Save progress, resume, skip, complete, and merge draft profile info
  router.patch(
    '/',
    validateBody(OnboardingStateUpdateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const user = await User.findById(req.user!.id);
        if (!user) {
          res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
          return;
        }

        const body = req.body;
        if (typeof body.onboardingStep === 'number') user.onboardingStep = body.onboardingStep;
        if (typeof body.onboardingCompleted === 'boolean') user.onboardingCompleted = body.onboardingCompleted;
        if (typeof body.onboardingDismissed === 'boolean') user.onboardingDismissed = body.onboardingDismissed;
        if (body.preferredLanguage) user.preferredLanguage = body.preferredLanguage;

        const existingData = user.onboardingData || {};
        user.onboardingData = {
          ...existingData,
          ...(body.documentIntent ? { documentIntent: body.documentIntent } : {}),
          ...(body.roleCategory !== undefined ? { roleCategory: body.roleCategory } : {}),
          ...(body.experienceLevel !== undefined ? { experienceLevel: body.experienceLevel } : {}),
          ...(body.profileDraft
            ? { profileDraft: { ...(existingData.profileDraft || {}), ...body.profileDraft } }
            : {}),
          updatedAt: new Date(),
        };
        user.markModified('onboardingData');
        await user.save();

        // Merge onboarding profile draft fields cleanly into ProfessionalProfile
        let profile = await ProfessionalProfile.findOne({ userId: user._id });
        if (!profile) {
          profile = new ProfessionalProfile({
            userId: user._id,
            personalInfo: {
              fullName: body.profileDraft?.fullName || user.name,
              email: user.email,
              location: body.profileDraft?.location || '',
            },
            headline: body.profileDraft?.headline || '',
            summary: body.profileDraft?.summary || '',
          });
        }

        if (body.profileDraft) {
          const draft = body.profileDraft;
          if (draft.fullName) {
            profile.personalInfo = { ...profile.personalInfo, fullName: draft.fullName };
          }
          if (draft.location !== undefined) {
            profile.personalInfo = { ...profile.personalInfo, location: draft.location };
          }
          if (draft.headline !== undefined) {
            profile.headline = draft.headline;
          }
          if (draft.summary !== undefined) {
            profile.summary = draft.summary;
          }
          if (Array.isArray(draft.skills) && draft.skills.length > 0) {
            const existingNames = new Set((profile.skills || []).map((s) => s.name.toLowerCase()));
            const nextSkills = [...(profile.skills || [])];
            for (const skillName of draft.skills) {
              const trimmed = String(skillName).trim();
              if (!trimmed || existingNames.has(trimmed.toLowerCase())) continue;
              existingNames.add(trimmed.toLowerCase());
              nextSkills.push({
                id: `sk-onb-${Date.now().toString(36)}-${nextSkills.length + 1}`,
                name: trimmed,
                level: 'advanced',
                order: nextSkills.length,
                provenance: 'onboarding',
              });
            }
            profile.skills = nextSkills;
          }
          profile.markModified('personalInfo');
          profile.markModified('skills');
        }
        await profile.save();

        const completeness = computeProfileCompleteness(profile.toObject() as any);

        res.status(200).json({
          success: true,
          data: {
            onboardingCompleted: Boolean(user.onboardingCompleted),
            onboardingDismissed: Boolean(user.onboardingDismissed),
            onboardingStep: user.onboardingStep ?? 1,
            onboardingData: user.onboardingData ?? {},
            preferredLanguage: user.preferredLanguage ?? 'auto',
            profileCompleteness: completeness,
          },
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'ONBOARDING_UPDATE_ERROR', message: err.message } });
      }
    }
  );

  return router;
}
