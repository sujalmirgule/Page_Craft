import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { computeProfileCompleteness } from '@pagecraft/schema';
import { Portfolio } from '../models/Portfolio.js';
import { Resume } from '../models/Resume.js';
import { ImportedResumeFile } from '../models/ImportedResumeFile.js';
import { SyncAuditEvent } from '../models/SyncAuditEvent.js';
import { CustomComponent } from '../models/CustomComponent.js';
import { ResumeShare } from '../models/ResumeShare.js';
import { User } from '../models/User.js';
import { getOrCreateProfileForUser } from './profile.routes.js';
import { buildRealDashboardRecommendations } from '../services/resumeAi.js';

export function createDashboardRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/dashboard/summary — Real authenticated metrics, activity & recommendations (zero mock counts)
  router.get('/summary', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.user!.id;
      const workspaceId = typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;

      const portfolioFilter: Record<string, any> = { isDeleted: { $ne: true } };
      if (workspaceId) {
        portfolioFilter.workspaceId = workspaceId;
      } else {
        portfolioFilter.ownerId = userId;
      }

      const [user, profile, portfolios, resumes, recentImports, recentSyncEvents, componentsCount, activeSharesCount] = await Promise.all([
        User.findById(userId),
        getOrCreateProfileForUser(userId),
        Portfolio.find(portfolioFilter).sort({ updatedAt: -1 }).limit(12),
        Resume.find({ userId }).sort({ updatedAt: -1 }).limit(12),
        ImportedResumeFile.find({ userId })
          .sort({ createdAt: -1 })
          .limit(5)
          .select('_id fileName extractionMethod status createdAt'),
        SyncAuditEvent.find({ userId })
          .sort({ createdAt: -1 })
          .limit(5)
          .select('_id direction targetType appliedFields rolledBackAt createdAt'),
        CustomComponent.countDocuments({ ownerId: userId }),
        ResumeShare.countDocuments({ userId, isActive: true }),
      ]);

      const completeness = computeProfileCompleteness(profile.toObject() as any);
      const publishedPortfoliosCount = portfolios.filter((p) => p.isPublished).length;
      const recommendations = buildRealDashboardRecommendations({
        profile,
        resumeCount: resumes.length,
        portfolioCount: portfolios.length,
        publishedPortfolioCount: publishedPortfoliosCount,
      });

      res.status(200).json({
        success: true,
        data: {
          user: {
            id: user?._id.toString() || userId,
            name: user?.name || req.user!.name,
            email: user?.email || req.user!.email,
            plan: user?.plan || req.user!.plan,
            onboardingCompleted: Boolean(user?.onboardingCompleted),
            onboardingDismissed: Boolean(user?.onboardingDismissed),
            onboardingStep: user?.onboardingStep ?? 1,
          },
          profile: {
            headline: profile.headline || '',
            completenessScore: completeness.score,
            missingRecommendedFields: completeness.missing,
            experienceCount: profile.workExperience?.length || 0,
            skillsCount: profile.skills?.length || 0,
            projectsCount: profile.projects?.length || 0,
          },
          metrics: {
            portfoliosCount: portfolios.length,
            publishedPortfoliosCount,
            draftPortfoliosCount: portfolios.length - publishedPortfoliosCount,
            resumesCount: resumes.length,
            componentsCount,
            activeSharesCount,
            pendingImportsCount: recentImports.filter((i) => i.status === 'pending_review').length,
          },
          recentPortfolios: portfolios.slice(0, 4).map((p) => ({
            id: p._id.toString(),
            title: p.title,
            slug: p.slug,
            isPublished: Boolean(p.isPublished),
            updatedAt: p.updatedAt?.toISOString?.(),
          })),
          recentResumes: resumes.slice(0, 4).map((r) => ({
            id: r._id.toString(),
            title: r.title,
            targetRole: r.targetRole || '',
            templateId: r.templateId,
            updatedAt: r.updatedAt?.toISOString?.(),
          })),
          recentImports: recentImports.map((i) => ({
            importId: i._id.toString(),
            fileName: i.fileName,
            extractionMethod: i.extractionMethod,
            status: i.status,
            createdAt: i.createdAt?.toISOString?.(),
          })),
          recentSyncEvents: recentSyncEvents.map((s) => ({
            id: s._id.toString(),
            direction: s.direction,
            targetType: s.targetType,
            appliedFieldsCount: s.appliedFields?.length || 0,
            rolledBackAt: s.rolledBackAt?.toISOString?.() || null,
            createdAt: s.createdAt?.toISOString?.(),
          })),
          recommendations,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'DASHBOARD_SUMMARY_ERROR', message: err.message } });
    }
  });

  return router;
}
