import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Portfolio } from '../models/Portfolio.js';
import { Workspace } from '../models/Workspace.js';
import { authenticate } from '../middleware/authenticate.js';
import { requirePortfolioAccess } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import {
  PortfolioCreateValidator,
  PortfolioUpdateValidator,
  PortfolioDuplicateValidator,
  ThemeApplyValidator,
  isReservedSlug,
  validatePortfolioSlug,
  buildUniqueSlugCandidate,
} from '@pagecraft/validation';
import { createStarterPortfolio } from '@pagecraft/schema';
import { clonePortfolioDocument } from '@pagecraft/document-engine';
import {
  THEME_PRESETS,
  COLOR_PALETTE_PRESETS,
  FONT_PAIRINGS,
  RADIUS_MAP,
  resolveThemeConfig,
} from '@pagecraft/theme-engine';
import { can } from '@pagecraft/permissions';
import type { PortfolioDocument } from '@pagecraft/types';
import type { IPortfolioDocument } from '../models/Portfolio.js';
import { registerPageAndNavigationRoutes } from './page.routes.js';
import { registerBlockRoutes } from './block.routes.js';
import { registerVersioningRoutes } from './versioning.routes.js';
import { registerPublishingRoutes } from './publishing.routes.js';
import { registerExportRoutes } from './export.routes.js';
import { PortfolioTrash } from '../models/PortfolioTrash.js';
import { PublishedSite } from '../models/PublishedSite.js';
import { getPlanEntitlements } from '../services/entitlements.js';

function sendInternalError(res: Response, code: string, err: unknown, fallbackMessage: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  const message = !isProd && err instanceof Error ? err.message : fallbackMessage;
  res.status(500).json({
    success: false,
    error: { code, message },
  });
}

function toPlainPortfolioDocument(portfolio: IPortfolioDocument): PortfolioDocument {
  const raw: any = typeof portfolio.toObject === 'function' ? portfolio.toObject() : portfolio;
  return {
    id: (raw._id ?? portfolio._id ?? 'portfolio-source').toString(),
    schemaVersion: raw.schemaVersion ?? 1,
    ownerId: raw.ownerId?.toString?.() ?? String(raw.ownerId ?? ''),
    workspaceId: raw.workspaceId?.toString?.() ?? String(raw.workspaceId ?? ''),
    slug: raw.slug,
    title: raw.title,
    isPublished: Boolean(raw.isPublished),
    editorMode: raw.editorMode ?? 'blocks',
    localComponents: Array.isArray(raw.localComponents) ? raw.localComponents : [],
    ...(raw.publishedAt ? { publishedAt: new Date(raw.publishedAt).toISOString() } : {}),
    ...(raw.customDomain ? { customDomain: raw.customDomain } : {}),
    settings: raw.settings ?? { allowSearchIndexing: true },
    seo: raw.seo ?? { metaTitle: '', metaDescription: '' },
    theme: raw.theme,
    navigation: raw.navigation ?? { showNavbar: true, sticky: true, links: [] },
    pages: Array.isArray(raw.pages) ? raw.pages : [],
    createdAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : new Date().toISOString(),
  };
}

async function resolveAvailableDuplicateSlug(baseSlug: string): Promise<string> {
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = buildUniqueSlugCandidate(baseSlug, attempt);
    if (!isReservedSlug(candidate)) {
      const existing = await Portfolio.findBySlug(candidate);
      if (!existing) {
        return candidate;
      }
    }
  }

  for (let fallback = 0; fallback < 10; fallback++) {
    const suffix = `-${crypto.randomBytes(3).toString('hex')}`;
    const trimmedBase = baseSlug.slice(0, Math.max(1, 50 - suffix.length)).replace(/-+$/g, '') || 'p';
    const candidate = `${trimmedBase}${suffix}`;
    if (!isReservedSlug(candidate)) {
      const existing = await Portfolio.findBySlug(candidate);
      if (!existing) {
        return candidate;
      }
    }
  }

  throw new Error('Failed to generate unique portfolio slug for duplicate');
}

export function createPortfolioRouter(jwtAccessSecret: string): Router {
  const router = Router();

  // All portfolio operations require an authenticated user
  router.use(authenticate(jwtAccessSecret));

  // ----------------------------------------------------
  // POST /api/v1/portfolios — Create new portfolio
  // ----------------------------------------------------
  router.post(
    '/',
    validateBody(PortfolioCreateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { workspaceId, title, slug, editorMode, theme, seo } = req.body;

        // 1. Validate workspaceId ObjectId
        if (!mongoose.isValidObjectId(workspaceId)) {
          res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_ID',
              message: 'Workspace identifier must be a valid MongoDB ObjectId',
            },
          });
          return;
        }

        // 2. Validate & reject reserved slug
        const slugCheck = validatePortfolioSlug(slug);
        if (!slugCheck.valid) {
          res.status(400).json({
            success: false,
            error: {
              code: slugCheck.code || 'INVALID_SLUG',
              message: slugCheck.error || 'Invalid portfolio slug',
            },
          });
          return;
        }
        const normalizedSlug = slugCheck.normalized;

        // 3. Workspace membership and RBAC check
        const workspace = await Workspace.findById(workspaceId);
        if (!workspace) {
          res.status(404).json({
            success: false,
            error: {
              code: 'WORKSPACE_NOT_FOUND',
              message: 'Target workspace not found',
            },
          });
          return;
        }

        let role = workspace.getMemberRole(req.user!.id);
        if (req.user!.role === 'super_admin' || req.user!.role === 'admin') {
          role = 'owner';
        }

        if (!role) {
          res.status(403).json({
            success: false,
            error: {
              code: 'FORBIDDEN',
              message: 'Access denied: You are not a member of this workspace',
            },
          });
          return;
        }

        if (!can(role, 'portfolio:create')) {
          res.status(403).json({
            success: false,
            error: {
              code: 'INSUFFICIENT_PERMISSIONS',
              message: `Role '${role}' lacks permission for 'portfolio:create'`,
            },
          });
          return;
        }

        // 4. Plan portfolio entitlement enforcement (when DB connected & non-admin)
        if (mongoose.connection.readyState === 1 && req.user!.role !== 'super_admin' && req.user!.role !== 'admin') {
          const entitlements = getPlanEntitlements(req.user!.plan);
          const currentCount = await Portfolio.countDocuments({
            ownerId: new mongoose.Types.ObjectId(req.user!.id),
          });
          if (currentCount >= entitlements.maxPortfolios) {
            res.status(403).json({
              success: false,
              error: {
                code: 'PLAN_LIMIT_REACHED',
                message: `Your ${entitlements.name} plan allows up to ${entitlements.maxPortfolios} portfolios. Upgrade to create more.`,
              },
            });
            return;
          }
        }

        // 5. Check slug uniqueness
        const existingPortfolio = await Portfolio.findBySlug(normalizedSlug);
        if (existingPortfolio) {
          res.status(409).json({
            success: false,
            error: {
              code: 'SLUG_IN_USE',
              message: `Slug '${normalizedSlug}' is already in use by another portfolio`,
            },
          });
          return;
        }

        // 5. Initialize starter portfolio document
        const starterDoc = createStarterPortfolio(req.user!.id, workspaceId, normalizedSlug);
        const initialMode = editorMode || 'blocks';
        const initialPages = starterDoc.pages.map((p) => ({
          ...p,
          editorMode: initialMode,
          freeformElements: [],
        }));

        const portfolio = new Portfolio({
          schemaVersion: Math.max(starterDoc.schemaVersion || 1, 2),
          ownerId: new mongoose.Types.ObjectId(req.user!.id),
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          slug: normalizedSlug,
          title: title.trim(),
          editorMode: initialMode,
          localComponents: [],
          isPublished: false,
          pages: initialPages,
          theme: theme ? resolveThemeConfig(starterDoc.theme, theme) : starterDoc.theme,
          seo: seo ? { ...starterDoc.seo, ...seo } : starterDoc.seo,
          settings: starterDoc.settings,
          navigation: starterDoc.navigation,
        });

        await portfolio.save();

        const plainPortfolio = toPlainPortfolioDocument(portfolio);
        res.status(201).json({
          success: true,
          data: {
            ...plainPortfolio,
            _id: plainPortfolio.id,
          },
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
      } catch (err: any) {
        if (err.code === 11000 || (err.name === 'MongoServerError' && err.code === 11000)) {
          const conflictSlug = req.body?.slug ? String(req.body.slug).toLowerCase().trim() : 'slug';
          res.status(409).json({
            success: false,
            error: {
              code: 'SLUG_IN_USE',
              message: `Slug '${conflictSlug}' is already in use by another portfolio`,
            },
          });
          return;
        }

        sendInternalError(res, 'CREATE_PORTFOLIO_ERROR', err, 'Failed to create portfolio');
      }
    }
  );

  // ----------------------------------------------------
  // GET /api/v1/portfolios — List accessible portfolios
  // ----------------------------------------------------
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const { workspaceId } = req.query;

      if (workspaceId && typeof workspaceId === 'string') {
        if (!mongoose.isValidObjectId(workspaceId)) {
          res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_ID',
              message: 'Workspace identifier must be a valid MongoDB ObjectId',
            },
          });
          return;
        }

        const workspace = await Workspace.findById(workspaceId);
        if (!workspace) {
          res.status(404).json({
            success: false,
            error: {
              code: 'WORKSPACE_NOT_FOUND',
              message: 'Target workspace not found',
            },
          });
          return;
        }

        const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
        const role = workspace.getMemberRole(req.user!.id);
        if (!isSuperAdmin && !role) {
          res.status(403).json({
            success: false,
            error: {
              code: 'FORBIDDEN',
              message: 'Access denied: You are not a member of this workspace',
            },
          });
          return;
        }

        const portfolios = await Portfolio.findByWorkspace(workspaceId);
        res.status(200).json({
          success: true,
          data: portfolios,
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
        return;
      }

      // If no workspaceId query param, list all portfolios across user's accessible workspaces
      const accessibleWorkspaces = await Workspace.findByUser(req.user!.id);
      const workspaceIds = accessibleWorkspaces.map((w) => w._id);

      const portfolios = await Portfolio.find({
        workspaceId: { $in: workspaceIds },
      }).sort({ updatedAt: -1 });

      res.status(200).json({
        success: true,
        data: portfolios,
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    } catch (err: any) {
      sendInternalError(res, 'FETCH_PORTFOLIOS_ERROR', err, 'Failed to fetch portfolios');
    }
  });

  // ----------------------------------------------------
  // GET /api/v1/portfolios/slug-availability — Check slug format, reservations & availability
  // ----------------------------------------------------
  router.get('/slug-availability', async (req: Request, res: Response): Promise<void> => {
    try {
      const rawSlug = req.query.slug;
      const excludePortfolioId = req.query.excludePortfolioId;

      if (typeof rawSlug !== 'string' || !rawSlug.trim()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_SLUG',
            message: 'Query parameter "slug" is required',
          },
        });
        return;
      }

      if (
        excludePortfolioId !== undefined &&
        (typeof excludePortfolioId !== 'string' || !mongoose.isValidObjectId(excludePortfolioId))
      ) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: 'excludePortfolioId must be a valid MongoDB ObjectId',
          },
        });
        return;
      }

      const checkResult = validatePortfolioSlug(rawSlug);
      if (!checkResult.valid) {
        res.status(200).json({
          success: true,
          data: {
            available: false,
            slug: checkResult.normalized,
            reason: checkResult.code,
            message: checkResult.error,
          },
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
        return;
      }

      const existing = excludePortfolioId
        ? await Portfolio.findOne({
            slug: checkResult.normalized,
            _id: { $ne: excludePortfolioId },
          })
        : await Portfolio.findBySlug(checkResult.normalized);

      if (existing) {
        res.status(200).json({
          success: true,
          data: {
            available: false,
            slug: checkResult.normalized,
            reason: 'SLUG_IN_USE',
            message: `Slug '${checkResult.normalized}' is already in use by another portfolio`,
          },
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          available: true,
          slug: checkResult.normalized,
        },
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    } catch (err: any) {
      sendInternalError(res, 'SLUG_CHECK_ERROR', err, 'Failed to check slug availability');
    }
  });

  // ----------------------------------------------------
  // GET /api/v1/portfolios/themes/presets — Official theme presets & typography options
  // ----------------------------------------------------
  router.get('/themes/presets', (_req: Request, res: Response): void => {
    res.status(200).json({
      success: true,
      data: {
        presets: THEME_PRESETS,
        colorPalettes: COLOR_PALETTE_PRESETS,
        fontPairings: FONT_PAIRINGS,
        borderRadiusOptions: RADIUS_MAP,
      },
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    });
  });

  // ----------------------------------------------------
  // GET /api/v1/portfolios/:id — Read single portfolio
  // ----------------------------------------------------
  router.get(
    '/:id',
    requirePortfolioAccess('portfolio:read'),
    (req: Request, res: Response): void => {
      if (!req.portfolio) {
        res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Portfolio not found' },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: req.portfolio,
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    }
  );

  // ----------------------------------------------------
  // PATCH /api/v1/portfolios/:id — Update portfolio metadata
  // ----------------------------------------------------
  router.patch(
    '/:id',
    requirePortfolioAccess('portfolio:update'),
    validateBody(PortfolioUpdateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({
            success: false,
            error: { code: 'NOT_FOUND', message: 'Portfolio not found' },
          });
          return;
        }

        const { title, slug, seo, settings, theme, editorMode, localComponents } = req.body;

        // If slug is changed, check format, reserved routes, and uniqueness
        if (slug !== undefined) {
          const slugCheck = validatePortfolioSlug(slug);
          if (!slugCheck.valid) {
            res.status(400).json({
              success: false,
              error: {
                code: slugCheck.code || 'INVALID_SLUG',
                message: slugCheck.error || 'Invalid portfolio slug',
              },
            });
            return;
          }

          const normalizedSlug = slugCheck.normalized;
          if (normalizedSlug !== portfolio.slug) {
            const existingPortfolio = await Portfolio.findOne({
              slug: normalizedSlug,
              _id: { $ne: portfolio._id },
            });

            if (existingPortfolio) {
              res.status(409).json({
                success: false,
                error: {
                  code: 'SLUG_IN_USE',
                  message: `Slug '${normalizedSlug}' is already in use by another portfolio`,
                },
              });
              return;
            }

            portfolio.slug = normalizedSlug;
          }
        }

        // Apply metadata updates safely preserving nested pages and blocks
        if (title !== undefined) {
          portfolio.title = title.trim();
        }

        if (seo !== undefined) {
          portfolio.seo = {
            ...portfolio.seo,
            ...seo,
          };
        }

        if (settings !== undefined) {
          portfolio.settings = {
            ...portfolio.settings,
            ...settings,
          };
        }

        if (theme !== undefined) {
          portfolio.theme = resolveThemeConfig(portfolio.theme, theme);
          portfolio.markModified('theme');
        }

        if (editorMode !== undefined) {
          (portfolio as any).editorMode = editorMode;
        }

        if (Array.isArray(localComponents)) {
          (portfolio as any).localComponents = localComponents;
          portfolio.markModified('localComponents');
        }

        await portfolio.save();

        res.status(200).json({
          success: true,
          data: portfolio,
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
      } catch (err: any) {
        if (err instanceof Error && (err.message.startsWith('INVALID_COLOR_VALUE:') || err.message.startsWith('INVALID_FONT_FAMILY:'))) {
          res.status(400).json({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: err.message,
            },
          });
          return;
        }

        if (err.code === 11000 || (err.name === 'MongoServerError' && err.code === 11000)) {
          res.status(409).json({
            success: false,
            error: {
              code: 'SLUG_IN_USE',
              message: 'Portfolio slug is already in use by another portfolio',
            },
          });
          return;
        }

        sendInternalError(res, 'UPDATE_PORTFOLIO_ERROR', err, 'Failed to update portfolio');
      }
    }
  );

  // ----------------------------------------------------
  // POST /api/v1/portfolios/:id/duplicate — Duplicate portfolio into independent copy (FR-10)
  // ----------------------------------------------------
  router.post(
    '/:id/duplicate',
    requirePortfolioAccess('portfolio:duplicate'),
    validateBody(PortfolioDuplicateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const sourcePortfolio = req.portfolio;
        if (!sourcePortfolio) {
          res.status(404).json({
            success: false,
            error: { code: 'NOT_FOUND', message: 'Source portfolio not found' },
          });
          return;
        }

        const { title, slug, workspaceId: requestedWorkspaceId } = req.body || {};

        // 0. Plan portfolio limit check (when DB connected & non-admin)
        if (mongoose.connection.readyState === 1 && req.user!.role !== 'super_admin' && req.user!.role !== 'admin') {
          const entitlements = getPlanEntitlements(req.user!.plan);
          const currentCount = await Portfolio.countDocuments({
            ownerId: new mongoose.Types.ObjectId(req.user!.id),
          });
          if (currentCount >= entitlements.maxPortfolios) {
            res.status(403).json({
              success: false,
              error: {
                code: 'PLAN_LIMIT_REACHED',
                message: `Your ${entitlements.name} plan allows up to ${entitlements.maxPortfolios} portfolios. Upgrade to Pro or Business to duplicate.`,
              },
            });
            return;
          }
        }

        // 1. Resolve target workspace & verify permission if targeting a different workspace
        const sourceWorkspaceId = sourcePortfolio.workspaceId.toString();
        let targetWorkspaceId = sourceWorkspaceId;

        if (requestedWorkspaceId !== undefined && requestedWorkspaceId !== sourceWorkspaceId) {
          if (!mongoose.isValidObjectId(requestedWorkspaceId)) {
            res.status(400).json({
              success: false,
              error: {
                code: 'INVALID_ID',
                message: 'Target workspaceId must be a valid MongoDB ObjectId',
              },
            });
            return;
          }

          const targetWorkspace = await Workspace.findById(requestedWorkspaceId);
          if (!targetWorkspace) {
            res.status(404).json({
              success: false,
              error: {
                code: 'WORKSPACE_NOT_FOUND',
                message: 'Target workspace not found',
              },
            });
            return;
          }

          const isSuperAdmin = req.user!.role === 'super_admin' || req.user!.role === 'admin';
          const targetRole = isSuperAdmin ? 'owner' : targetWorkspace.getMemberRole(req.user!.id);

          if (!targetRole) {
            res.status(403).json({
              success: false,
              error: {
                code: 'FORBIDDEN',
                message: 'Cross-workspace access denied: You are not a member of the target workspace',
              },
            });
            return;
          }

          if (!can(targetRole, 'portfolio:create')) {
            res.status(403).json({
              success: false,
              error: {
                code: 'INSUFFICIENT_PERMISSIONS',
                message: `Role '${targetRole}' lacks permission for 'portfolio:create' in target workspace`,
              },
            });
            return;
          }

          targetWorkspaceId = requestedWorkspaceId;
        }

        // 2. Resolve and validate target slug
        let targetSlug: string;
        if (slug !== undefined) {
          const slugCheck = validatePortfolioSlug(slug);
          if (!slugCheck.valid) {
            res.status(400).json({
              success: false,
              error: {
                code: slugCheck.code || 'INVALID_SLUG',
                message: slugCheck.error || 'Invalid portfolio slug',
              },
            });
            return;
          }

          const existing = await Portfolio.findBySlug(slugCheck.normalized);
          if (existing) {
            res.status(409).json({
              success: false,
              error: {
                code: 'SLUG_IN_USE',
                message: `Slug '${slugCheck.normalized}' is already in use by another portfolio`,
              },
            });
            return;
          }

          targetSlug = slugCheck.normalized;
        } else {
          targetSlug = await resolveAvailableDuplicateSlug(sourcePortfolio.slug);
        }

        // 3. Deep-clone canonical document with fresh portfolio, page, and block identities
        const sourcePlain = toPlainPortfolioDocument(sourcePortfolio);
        const clonedDoc = clonePortfolioDocument(sourcePlain, {
          newPortfolioId: '',
          slug: targetSlug,
          title,
          ownerId: req.user!.id,
          workspaceId: targetWorkspaceId,
          generateId: (prefix) => `${prefix}-${crypto.randomUUID()}`,
        });

        const duplicatedPortfolio = new Portfolio({
          schemaVersion: clonedDoc.schemaVersion,
          ownerId: new mongoose.Types.ObjectId(req.user!.id),
          workspaceId: new mongoose.Types.ObjectId(targetWorkspaceId),
          slug: clonedDoc.slug,
          title: clonedDoc.title,
          editorMode: clonedDoc.editorMode ?? 'blocks',
          localComponents: clonedDoc.localComponents ?? [],
          isPublished: false,
          settings: clonedDoc.settings,
          seo: clonedDoc.seo,
          theme: clonedDoc.theme,
          navigation: clonedDoc.navigation,
          pages: clonedDoc.pages,
        });

        await duplicatedPortfolio.save();

        res.status(201).json({
          success: true,
          data: duplicatedPortfolio,
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
      } catch (err: any) {
        if (err.code === 11000 || (err.name === 'MongoServerError' && err.code === 11000)) {
          res.status(409).json({
            success: false,
            error: {
              code: 'SLUG_IN_USE',
              message: 'Duplicate slug collision encountered; please retry with a distinct slug',
            },
          });
          return;
        }

        sendInternalError(res, 'DUPLICATE_PORTFOLIO_ERROR', err, 'Failed to duplicate portfolio');
      }
    }
  );

  // ----------------------------------------------------
  // PATCH & PUT /api/v1/portfolios/:id/theme — Apply theme preset or custom theme tokens
  // Preserves all pages, blocks, content, assets, navigation, SEO, and settings.
  // ----------------------------------------------------
  const handleApplyTheme = async (req: Request, res: Response): Promise<void> => {
    try {
      const portfolio = req.portfolio;
      if (!portfolio) {
        res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Portfolio not found' },
        });
        return;
      }

      const nextTheme = resolveThemeConfig(portfolio.theme, req.body);
      portfolio.theme = nextTheme;
      portfolio.markModified('theme');
      await portfolio.save();

      res.status(200).json({
        success: true,
        data: portfolio,
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    } catch (err: any) {
      if (err instanceof Error && err.message.startsWith('INVALID_THEME_PRESET:')) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_THEME_PRESET',
            message: err.message.replace(/^INVALID_THEME_PRESET:\s*/, ''),
          },
        });
        return;
      }

      if (
        err instanceof Error &&
        (err.message.startsWith('INVALID_COLOR_VALUE:') || err.message.startsWith('INVALID_FONT_FAMILY:'))
      ) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: err.message,
          },
        });
        return;
      }

      sendInternalError(res, 'APPLY_THEME_ERROR', err, 'Failed to apply theme configuration');
    }
  };

  router.patch(
    '/:id/theme',
    requirePortfolioAccess('portfolio:update'),
    validateBody(ThemeApplyValidator),
    handleApplyTheme
  );

  router.put(
    '/:id/theme',
    requirePortfolioAccess('portfolio:update'),
    validateBody(ThemeApplyValidator),
    handleApplyTheme
  );

  // ----------------------------------------------------
  // DELETE /api/v1/portfolios/:id — Delete portfolio
  // ----------------------------------------------------
  router.delete(
    '/:id',
    requirePortfolioAccess('portfolio:delete'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({
            success: false,
            error: { code: 'NOT_FOUND', message: 'Portfolio not found' },
          });
          return;
        }

        const permanent = req.query.permanent === 'true';
        let archivedToTrashId: string | undefined;

        if (!permanent && mongoose.connection.readyState === 1) {
          const trashEntry = new PortfolioTrash({
            originalPortfolioId: portfolio._id,
            workspaceId: portfolio.workspaceId,
            ownerId: portfolio.ownerId,
            deletedBy: new mongoose.Types.ObjectId(req.user!.id),
            originalSlug: portfolio.slug,
            title: portfolio.title,
            snapshot: toPlainPortfolioDocument(portfolio),
          });
          await trashEntry.save();
          archivedToTrashId = trashEntry._id.toString();
          await PublishedSite.updateOne({ portfolioId: portfolio._id }, { $set: { isActive: false } });
        }

        await Portfolio.findByIdAndDelete(portfolio._id);

        res.status(200).json({
          success: true,
          data: {
            id: portfolio._id.toString(),
            ...(archivedToTrashId ? { trashedId: archivedToTrashId, retentionDays: 7 } : {}),
            message: archivedToTrashId ? 'Portfolio moved to 7-day Trash' : 'Portfolio deleted successfully',
          },
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
      } catch (err: any) {
        sendInternalError(res, 'DELETE_PORTFOLIO_ERROR', err, 'Failed to delete portfolio');
      }
    }
  );

  // Register nested Page CRUD, Navigation, Block CRUD, Versioning, Publishing, and Export routes
  registerPageAndNavigationRoutes(router);
  registerBlockRoutes(router);
  registerVersioningRoutes(router);
  registerPublishingRoutes(router);
  registerExportRoutes(router);

  return router;
}
