import crypto from 'node:crypto';
import express, { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requirePortfolioAccess } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { aiRateLimiter } from '../auth/rate-limiter.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { Portfolio, IPortfolioDocument } from '../models/Portfolio.js';
import { PublishedSite } from '../models/PublishedSite.js';
import {
  AiConversationSession,
  IAssistantActionProposal,
} from '../models/AiConversationSession.js';
import { createDefaultBlock, OFFICIAL_BLOCK_TYPES } from '@pagecraft/schema';
import { can } from '@pagecraft/permissions';
import { normalizeBlockOrder } from '@pagecraft/document-engine';
import { resolveThemeConfig } from '@pagecraft/theme-engine';
import {
  generateBioSuggestion,
  enhanceProjectOrExperienceBullets,
  generateSeoSuggestion,
  critiquePortfolioDocument,
  isAiProviderConfigured,
  runPagecraftAssistantTurn,
  transcribeSpeechWithGroq,
  AiUpstreamError,
} from '../services/ai.js';
import { generateAiPortfolioDraftFromPrompt } from '../services/resumeAi.js';
import { ProfessionalProfile } from '../models/ProfessionalProfile.js';
import { AiPortfolioGenerateValidator } from '@pagecraft/validation';
import { getPlanEntitlements, ProviderNotConfiguredError } from '../services/entitlements.js';
import type { BlockType, OfficialBlockType } from '@pagecraft/types';

const BioAiSchema = z.object({
  roleTitle: z.string().min(2).max(120),
  skills: z.array(z.string().min(1).max(60)).min(1).max(20),
  tone: z.string().max(60).optional(),
  currentBio: z.string().max(1000).optional(),
});

const BulletsAiSchema = z.object({
  contextTitle: z.string().min(2).max(120),
  items: z.array(z.string().min(2).max(400)).min(1).max(12),
  targetStyle: z.string().max(80).optional(),
});

const OnboardingUpdateSchema = z.object({
  onboardingCompleted: z.boolean().optional(),
  onboardingDismissed: z.boolean().optional(),
  preferredLanguage: z.enum(['auto', 'en', 'hi', 'hinglish']).optional(),
});

const AssistantChatSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string().min(1, 'Message cannot be empty').max(2000),
  route: z.string().max(200).default('/dashboard'),
  activeFeature: z.string().max(80).optional(),
  portfolioId: z.string().optional(),
  languageHint: z.enum(['auto', 'en', 'hi', 'hinglish']).default('auto'),
  diagnostics: z
    .array(
      z.object({
        code: z.string().max(80).optional(),
        message: z.string().max(400).optional(),
        endpoint: z.string().max(150).optional(),
        status: z.number().int().optional(),
        feature: z.string().max(80).optional(),
        timestamp: z.string().max(60).optional(),
      })
    )
    .max(10)
    .optional(),
});

const ConfirmActionSchema = z.object({
  sessionId: z.string().min(1),
  actionId: z.string().min(1),
  confirmed: z.literal(true),
});

async function enforceAiQuota(userId: string): Promise<{ allowed: boolean; limit: number; used: number }> {
  const user = await User.findById(userId);
  if (!user) return { allowed: false, limit: 0, used: 0 };

  const entitlements = getPlanEntitlements(user.plan);
  const now = new Date();
  const resetDue = !user.aiQuotaResetAt || user.aiQuotaResetAt <= now;

  if (resetDue) {
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    user.aiRequestsThisMonth = 0;
    user.aiQuotaResetAt = nextMonth;
    await user.save();
  }

  const used = user.aiRequestsThisMonth ?? 0;
  return {
    allowed: used < entitlements.aiRequestsPerMonth,
    limit: entitlements.aiRequestsPerMonth,
    used,
  };
}

function toPortfolioSummary(p: IPortfolioDocument) {
  return {
    title: p.title,
    seo: p.seo,
    pages: p.pages,
  };
}

function sendAiError(res: Response, err: any, fallbackCode: string): void {
  if (err instanceof ProviderNotConfiguredError) {
    res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof AiUpstreamError) {
    res.status(err.status).json({ success: false, error: { code: err.code, message: err.message } });
    return;
  }
  res.status(502).json({
    success: false,
    error: {
      code: fallbackCode,
      message: process.env.NODE_ENV === 'production' ? 'AI processing failed upstream' : err?.message || 'AI error',
    },
  });
}

export function createAiRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // ----------------------------------------------------
  // ASSISTANT STATE & ONBOARDING LIFECYCLE
  // ----------------------------------------------------
  router.get('/assistant/state', async (req: Request, res: Response): Promise<void> => {
    try {
      const user = await User.findById(req.user!.id);
      if (!user) {
        res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
        return;
      }

      const entitlements = getPlanEntitlements(user.plan);
      const providerStatus = isAiProviderConfigured();
      const sessions = await AiConversationSession.find({
        userId: new mongoose.Types.ObjectId(req.user!.id),
      })
        .sort({ updatedAt: -1 })
        .limit(10)
        .select('_id title languageHint activeRoute updatedAt createdAt');

      res.status(200).json({
        success: true,
        data: {
          onboardingCompleted: Boolean(user.onboardingCompleted),
          onboardingDismissed: Boolean(user.onboardingDismissed),
          preferredLanguage: user.preferredLanguage || 'auto',
          providerConfigured: providerStatus.configured,
          activeProvider: providerStatus.activeProvider,
          quota: {
            used: user.aiRequestsThisMonth ?? 0,
            limit: entitlements.aiRequestsPerMonth,
          },
          sessions,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'ASSISTANT_STATE_ERROR', message: err.message } });
    }
  });

  router.post(
    '/assistant/onboarding',
    validateBody(OnboardingUpdateSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const updated = await User.findByIdAndUpdate(
          req.user!.id,
          {
            $set: {
              ...(req.body.onboardingCompleted !== undefined
                ? { onboardingCompleted: req.body.onboardingCompleted }
                : {}),
              ...(req.body.onboardingDismissed !== undefined
                ? { onboardingDismissed: req.body.onboardingDismissed }
                : {}),
              ...(req.body.preferredLanguage !== undefined
                ? { preferredLanguage: req.body.preferredLanguage }
                : {}),
            },
          },
          { returnDocument: 'after' }
        );
        res.status(200).json({
          success: true,
          data: {
            onboardingCompleted: Boolean(updated?.onboardingCompleted),
            onboardingDismissed: Boolean(updated?.onboardingDismissed),
            preferredLanguage: updated?.preferredLanguage || 'auto',
          },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'ONBOARDING_UPDATE_ERROR', message: err.message } });
      }
    }
  );

  // ----------------------------------------------------
  // VOICE SPEECH-TO-TEXT (GROQ WHISPER)
  // ----------------------------------------------------
  router.post(
    '/voice/transcribe',
    aiRateLimiter,
    express.raw({
      type: ['audio/*', 'video/webm', 'application/octet-stream'],
      limit: '10mb',
    }),
    async (req: Request, res: Response): Promise<void> => {
      try {
        let audioBuffer: Buffer;
        let mimeType = String(req.headers['content-type'] || 'audio/webm');
        let languageHint = (typeof req.query.languageHint === 'string'
          ? req.query.languageHint
          : 'auto') as 'auto' | 'en' | 'hi' | 'hinglish';
        let filename: string | undefined;

        if (Buffer.isBuffer(req.body)) {
          audioBuffer = req.body;
        } else if (req.body && typeof req.body === 'object' && typeof req.body.audioBase64 === 'string') {
          audioBuffer = Buffer.from(req.body.audioBase64, 'base64');
          mimeType = String(req.body.mimeType || 'audio/webm');
          filename = typeof req.body.filename === 'string' ? req.body.filename : undefined;
          if (req.body.languageHint) languageHint = req.body.languageHint;
        } else {
          res.status(400).json({
            success: false,
            error: { code: 'EMPTY_AUDIO_INPUT', message: 'Audio payload or audioBase64 is required.' },
          });
          return;
        }

        const result = await transcribeSpeechWithGroq({
          audioBuffer,
          mimeType,
          filename,
          languageHint,
        });

        res.status(200).json({
          success: true,
          data: result,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        sendAiError(res, err, 'VOICE_TRANSCRIBE_ERROR');
      }
    }
  );

  // ----------------------------------------------------
  // CONTEXT-AWARE INTELLIGENT ASSISTANT CHAT
  // ----------------------------------------------------
  router.post(
    '/assistant/chat',
    aiRateLimiter,
    validateBody(AssistantChatSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const quota = await enforceAiQuota(req.user!.id);
        if (!quota.allowed) {
          res.status(402).json({
            success: false,
            error: {
              code: 'AI_QUOTA_EXCEEDED',
              message: `Monthly AI quota reached (${quota.used}/${quota.limit}). Upgrade your plan to continue.`,
            },
          });
          return;
        }

        const user = await User.findById(req.user!.id);
        if (!user) {
          res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
          return;
        }

        const { sessionId, message, route, activeFeature, portfolioId, languageHint, diagnostics } = req.body;

        // Authorization-checked portfolio context resolution (never expose foreign tenant portfolios!)
        let activePortfolioSummary:
          | {
              id: string;
              title: string;
              slug: string;
              isPublished: boolean;
              pagesCount: number;
              pageTitles: string[];
              blockTypes: string[];
              themeFont: string;
              hasCustomDomain: boolean;
            }
          | undefined;

        if (portfolioId && mongoose.isValidObjectId(portfolioId)) {
          const targetPortfolio = await Portfolio.findById(portfolioId);
          if (targetPortfolio) {
            const ws = await Workspace.findById(targetPortfolio.workspaceId);
            const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
            const memberRole = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
            if (!memberRole || !can(memberRole, 'portfolio:read')) {
              res.status(403).json({
                success: false,
                error: {
                  code: 'FORBIDDEN',
                  message: 'Assistant cannot inspect a portfolio you do not have access to.',
                },
              });
              return;
            }
            activePortfolioSummary = {
              id: targetPortfolio._id.toString(),
              title: targetPortfolio.title,
              slug: targetPortfolio.slug,
              isPublished: Boolean(targetPortfolio.isPublished),
              pagesCount: targetPortfolio.pages.length,
              pageTitles: targetPortfolio.pages.map((p) => p.title),
              blockTypes: Array.from(new Set(targetPortfolio.pages.flatMap((p) => p.blocks.map((b) => b.type)))),
              themeFont: targetPortfolio.theme?.fontFamily || 'Inter',
              hasCustomDomain: Boolean(targetPortfolio.customDomain?.domain),
            };
          }
        }

        let session: any = null;
        if (sessionId) {
          if (!mongoose.isValidObjectId(sessionId)) {
            res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid sessionId' } });
            return;
          }
          session = await AiConversationSession.findOne({
            _id: sessionId,
            userId: new mongoose.Types.ObjectId(req.user!.id),
          });
          if (!session) {
            res.status(404).json({
              success: false,
              error: { code: 'SESSION_NOT_FOUND', message: 'Conversation session not found or inaccessible' },
            });
            return;
          }
        } else {
          session = new AiConversationSession({
            userId: new mongoose.Types.ObjectId(req.user!.id),
            title: message.trim().slice(0, 60),
            languageHint,
            activeRoute: route,
            ...(activePortfolioSummary ? { portfolioId: new mongoose.Types.ObjectId(activePortfolioSummary.id) } : {}),
            messages: [],
          });
        }

        const userWorkspaces = await Workspace.findByUser(req.user!.id);
        const portfolioCount = await Portfolio.countDocuments({
          workspaceId: { $in: userWorkspaces.map((w) => w._id) },
        });

        const turn = await runPagecraftAssistantTurn({
          userMessage: message,
          languageHint,
          history: session.messages.map((m: any) => ({ role: m.role, content: m.content })),
          context: {
            userName: user.name,
            userPlan: user.plan,
            userRole: user.role,
            route,
            activeFeature,
            onboardingCompleted: Boolean(user.onboardingCompleted),
            onboardingDismissed: Boolean(user.onboardingDismissed),
            portfolioCount,
            activePortfolioSummary,
            diagnostics,
          },
        });

        session.activeRoute = route;
        session.languageHint = languageHint;
        session.messages.push(
          { role: 'user', content: message.trim(), language: languageHint, createdAt: new Date() },
          {
            role: 'assistant',
            content: turn.reply,
            language: turn.detectedLanguage,
            ...(turn.actionProposal ? { actionProposal: turn.actionProposal } : {}),
            createdAt: new Date(),
          }
        );
        if (session.messages.length > 40) {
          session.messages = session.messages.slice(-40);
        }
        await session.save();

        await User.findByIdAndUpdate(req.user!.id, { $inc: { aiRequestsThisMonth: 1 } });

        res.status(200).json({
          success: true,
          data: {
            sessionId: session._id.toString(),
            reply: turn.reply,
            detectedLanguage: turn.detectedLanguage,
            actionProposal: turn.actionProposal || null,
            provider: turn.provider,
            model: turn.model,
          },
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        sendAiError(res, err, 'AI_ASSISTANT_CHAT_ERROR');
      }
    }
  );

  // ----------------------------------------------------
  // CONFIRMED ASSISTANT ACTION EXECUTION (RBAC ENFORCED)
  // ----------------------------------------------------
  router.post(
    '/assistant/confirm-action',
    aiRateLimiter,
    validateBody(ConfirmActionSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { sessionId, actionId } = req.body;
        if (!mongoose.isValidObjectId(sessionId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid sessionId' } });
          return;
        }

        const session = await AiConversationSession.findOne({
          _id: sessionId,
          userId: new mongoose.Types.ObjectId(req.user!.id),
        });
        if (!session) {
          res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Session not found' } });
          return;
        }

        const msgWithAction = session.messages.find((m) => m.actionProposal?.id === actionId);
        const proposal: IAssistantActionProposal | undefined = msgWithAction?.actionProposal;
        if (!proposal) {
          res.status(404).json({ success: false, error: { code: 'ACTION_NOT_FOUND', message: 'Proposed action not found' } });
          return;
        }
        if (proposal.confirmed) {
          res.status(409).json({ success: false, error: { code: 'ACTION_ALREADY_EXECUTED', message: 'This action has already been confirmed and executed.' } });
          return;
        }

        const targetPortfolioId = proposal.portfolioId || session.portfolioId?.toString();
        if (!targetPortfolioId || !mongoose.isValidObjectId(targetPortfolioId)) {
          res.status(400).json({ success: false, error: { code: 'PORTFOLIO_REQUIRED', message: 'An authorized portfolioId is required for this action.' } });
          return;
        }

        const portfolio = await Portfolio.findById(targetPortfolioId);
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Target portfolio not found' } });
          return;
        }

        const ws = await Workspace.findById(portfolio.workspaceId);
        const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
        const role = isSuperAdmin ? 'owner' : ws?.getMemberRole(req.user!.id);
        const requiredAction =
          proposal.type === 'publish_portfolio' || proposal.type === 'unpublish_portfolio'
            ? 'portfolio:publish'
            : 'portfolio:update';

        if (!role || !can(role, requiredAction)) {
          res.status(403).json({
            success: false,
            error: { code: 'INSUFFICIENT_PERMISSIONS', message: `Role lacks '${requiredAction}' permission.` },
          });
          return;
        }

        let executionSummary = '';
        if (proposal.type === 'add_block') {
          const requestedType = String(proposal.payload?.blockType || 'projects') as BlockType;
          if (!(OFFICIAL_BLOCK_TYPES as readonly string[]).includes(requestedType)) {
            res.status(400).json({ success: false, error: { code: 'INVALID_BLOCK_TYPE', message: `Unsupported block type '${requestedType}'` } });
            return;
          }
          const page = portfolio.pages.find((p) => p.isHomePage) || portfolio.pages[0];
          if (!page) {
            res.status(400).json({ success: false, error: { code: 'NO_PAGES', message: 'Portfolio has no pages' } });
            return;
          }
          const newBlock = createDefaultBlock(requestedType as OfficialBlockType, `block-${crypto.randomUUID()}`, page.blocks.length);
          page.blocks = normalizeBlockOrder([...page.blocks, newBlock]);
          portfolio.markModified('pages');
          await portfolio.save();
          executionSummary = `Added a new '${requestedType}' block to page '${page.title}'.`;
        } else if (proposal.type === 'apply_theme_preset') {
          const presetId = String(proposal.payload?.presetId || 'emerald-slate');
          portfolio.theme = resolveThemeConfig(portfolio.theme, { presetId });
          portfolio.markModified('theme');
          await portfolio.save();
          executionSummary = `Applied theme preset '${presetId}' cleanly without altering portfolio content.`;
        } else if (proposal.type === 'publish_portfolio') {
          const now = new Date();
          portfolio.isPublished = true;
          portfolio.publishedAt = now;
          await portfolio.save();
          await PublishedSite.findOneAndUpdate(
            { portfolioId: portfolio._id },
            {
              $set: {
                workspaceId: portfolio.workspaceId,
                ownerId: portfolio.ownerId,
                slug: portfolio.slug,
                publishedBy: req.user!.id,
                publishedAt: now,
                snapshot: JSON.parse(JSON.stringify(portfolio.toObject())),
                isActive: true,
              },
              $inc: { publishVersion: 1 },
            },
            { upsert: true, returnDocument: 'after' }
          );
          executionSummary = `Published immutable snapshot for /p/${portfolio.slug}.`;
        } else if (proposal.type === 'unpublish_portfolio') {
          portfolio.isPublished = false;
          await portfolio.save();
          await PublishedSite.updateOne({ portfolioId: portfolio._id }, { $set: { isActive: false } });
          executionSummary = `Unpublished portfolio /p/${portfolio.slug}.`;
        } else {
          res.status(400).json({ success: false, error: { code: 'UNSUPPORTED_ACTION', message: 'Unsupported action type' } });
          return;
        }

        proposal.confirmed = true;
        proposal.executedAt = new Date();
        session.markModified('messages');
        await session.save();

        res.status(200).json({
          success: true,
          data: {
            executed: true,
            actionType: proposal.type,
            summary: executionSummary,
            portfolio,
          },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'CONFIRM_ACTION_ERROR', message: err.message } });
      }
    }
  );

  // ----------------------------------------------------
  // CONVERSATION SESSION PRIVACY (OWNER-ISOLATED)
  // ----------------------------------------------------
  router.get('/assistant/sessions/:sessionId', async (req: Request, res: Response): Promise<void> => {
    try {
      const sessionId = String(req.params.sessionId);
      if (!mongoose.isValidObjectId(sessionId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid sessionId' } });
        return;
      }

      const session = await AiConversationSession.findOne({
        _id: sessionId,
        userId: new mongoose.Types.ObjectId(req.user!.id),
      });
      if (!session) {
        res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Conversation not found' } });
        return;
      }
      res.status(200).json({ success: true, data: session });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'SESSION_FETCH_ERROR', message: err.message } });
    }
  });

  router.delete('/assistant/sessions/:sessionId', async (req: Request, res: Response): Promise<void> => {
    try {
      const sessionId = String(req.params.sessionId);
      if (!mongoose.isValidObjectId(sessionId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid sessionId' } });
        return;
      }

      const deleted = await AiConversationSession.findOneAndDelete({
        _id: sessionId,
        userId: new mongoose.Types.ObjectId(req.user!.id),
      });
      if (!deleted) {
        res.status(404).json({ success: false, error: { code: 'SESSION_NOT_FOUND', message: 'Conversation not found' } });
        return;
      }
      res.status(200).json({ success: true, data: { deleted: true } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'SESSION_DELETE_ERROR', message: err.message } });
    }
  });

  // ----------------------------------------------------
  // PORTFOLIO-SCOPED AI GENERATION ENDPOINTS
  // ----------------------------------------------------
  router.post(
    '/portfolios/:portfolioId/bio',
    aiRateLimiter,
    requirePortfolioAccess('portfolio:update'),
    validateBody(BioAiSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const quota = await enforceAiQuota(req.user!.id);
        if (!quota.allowed) {
          res.status(402).json({
            success: false,
            error: {
              code: 'AI_QUOTA_EXCEEDED',
              message: `Monthly AI quota reached (${quota.used}/${quota.limit}). Upgrade your plan to continue.`,
            },
          });
          return;
        }

        const suggestion = await generateBioSuggestion(req.body);
        await User.findByIdAndUpdate(req.user!.id, { $inc: { aiRequestsThisMonth: 1 } });

        res.status(200).json({
          success: true,
          data: suggestion,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        sendAiError(res, err, 'AI_BIO_ERROR');
      }
    }
  );

  router.post(
    '/portfolios/:portfolioId/enhance-bullets',
    aiRateLimiter,
    requirePortfolioAccess('portfolio:update'),
    validateBody(BulletsAiSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const quota = await enforceAiQuota(req.user!.id);
        if (!quota.allowed) {
          res.status(402).json({
            success: false,
            error: {
              code: 'AI_QUOTA_EXCEEDED',
              message: `Monthly AI quota reached (${quota.used}/${quota.limit}). Upgrade your plan to continue.`,
            },
          });
          return;
        }

        const result = await enhanceProjectOrExperienceBullets(req.body);
        await User.findByIdAndUpdate(req.user!.id, { $inc: { aiRequestsThisMonth: 1 } });

        res.status(200).json({
          success: true,
          data: result,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        sendAiError(res, err, 'AI_BULLETS_ERROR');
      }
    }
  );

  router.post(
    '/portfolios/:portfolioId/seo',
    aiRateLimiter,
    requirePortfolioAccess('portfolio:update'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const quota = await enforceAiQuota(req.user!.id);
        if (!quota.allowed) {
          res.status(402).json({
            success: false,
            error: {
              code: 'AI_QUOTA_EXCEEDED',
              message: `Monthly AI quota reached (${quota.used}/${quota.limit}). Upgrade your plan to continue.`,
            },
          });
          return;
        }

        const seo = await generateSeoSuggestion(toPortfolioSummary(portfolio));
        await User.findByIdAndUpdate(req.user!.id, { $inc: { aiRequestsThisMonth: 1 } });

        res.status(200).json({
          success: true,
          data: seo,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        sendAiError(res, err, 'AI_SEO_ERROR');
      }
    }
  );

  router.post(
    '/portfolios/:portfolioId/critique',
    aiRateLimiter,
    requirePortfolioAccess('portfolio:read'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const quota = await enforceAiQuota(req.user!.id);
        if (!quota.allowed) {
          res.status(402).json({
            success: false,
            error: {
              code: 'AI_QUOTA_EXCEEDED',
              message: `Monthly AI quota reached (${quota.used}/${quota.limit}). Upgrade your plan to continue.`,
            },
          });
          return;
        }

        const critique = await critiquePortfolioDocument(toPortfolioSummary(portfolio));
        await User.findByIdAndUpdate(req.user!.id, { $inc: { aiRequestsThisMonth: 1 } });

        res.status(200).json({
          success: true,
          data: critique,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        sendAiError(res, err, 'AI_CRITIQUE_ERROR');
      }
    }
  );

  // POST /api/v1/ai/portfolios/generate-draft — Generate canonical portfolio draft from prompt + verified Profile
  router.post(
    '/portfolios/generate-draft',
    aiRateLimiter,
    validateBody(AiPortfolioGenerateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const quota = await enforceAiQuota(req.user!.id);
        if (!quota.allowed) {
          res.status(402).json({
            success: false,
            error: {
              code: 'AI_QUOTA_EXCEEDED',
              message: `Monthly AI quota reached (${quota.used}/${quota.limit}).`,
            },
          });
          return;
        }

        const profile = req.body.useProfile ? await ProfessionalProfile.findOne({ userId: req.user!.id }) : null;
        const draft = await generateAiPortfolioDraftFromPrompt({
          prompt: req.body.prompt,
          preferredMode: req.body.preferredMode,
          profile,
        });
        await User.findByIdAndUpdate(req.user!.id, { $inc: { aiRequestsThisMonth: 1 } });

        res.status(200).json({
          success: true,
          data: draft,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        sendAiError(res, err, 'AI_PORTFOLIO_DRAFT_ERROR');
      }
    }
  );

  return router;
}
