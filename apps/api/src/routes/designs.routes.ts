import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { verifyAccessToken } from '../auth/jwt.js';
import { validateBody } from '../middleware/validate.js';
import { Portfolio } from '../models/Portfolio.js';
import { Workspace } from '../models/Workspace.js';
import { ReusableDesign } from '../models/ReusableDesign.js';
import { DesignPurchase } from '../models/DesignPurchase.js';
import { PaymentTransaction } from '../models/PaymentTransaction.js';
import { can } from '@pagecraft/permissions';
import { clonePortfolioDocument } from '@pagecraft/document-engine';
import {
  normalizeSlug,
  validatePortfolioSlug,
  SafeMediaUrlSchema,
} from '@pagecraft/validation';
import {
  calculateRevenueSplit,
  createRazorpayOrder,
  verifyRazorpayPaymentSignature,
} from '../services/razorpay.js';
import { ProviderNotConfiguredError } from '../services/entitlements.js';
import { recordPortfolioSnapshot } from './versioning.routes.js';
import type { PortfolioDocument } from '@pagecraft/types';

function resolveOptionalUserId(req: Request, jwtAccessSecret: string): string | null {
  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    } else if (req.cookies?.access_token) {
      token = req.cookies.access_token;
    }
    if (!token) return null;
    const payload = verifyAccessToken(token, jwtAccessSecret);
    return payload.userId || null;
  } catch {
    return null;
  }
}

const ContributeDesignSchema = z.object({
  portfolioId: z.string().min(1),
  title: z.string().min(2).max(120),
  slug: z.string().min(3).max(50).optional(),
  description: z.string().min(10).max(500),
  category: z.enum(['software-engineer', 'designer', 'product-manager', 'student', 'other']),
  tags: z.array(z.string().max(30)).max(8).default([]),
  visibility: z.enum(['free', 'paid', 'private']).default('free'),
  priceInr: z.number().min(0).max(50000).default(0),
  thumbnailUrl: SafeMediaUrlSchema.optional().or(z.literal('')),
});

const ApplyDesignSchema = z.object({
  workspaceId: z.string().min(1),
  title: z.string().min(1).max(120).optional(),
  slug: z.string().min(3).max(50),
});

const ApplyToExistingPortfolioSchema = z.object({
  confirmOverwrite: z.literal(true),
});

const VerifyDesignPaymentSchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export function createDesignsRouter(jwtAccessSecret: string): Router {
  const router = Router();

  // GET /api/v1/designs — Public gallery of Free & Paid Reusable Designs (+ caller's Private designs when visibility='private')
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : undefined;
      const visibility = typeof req.query.visibility === 'string' ? req.query.visibility.trim().toLowerCase() : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;

      const filter: Record<string, any> = {
        moderationStatus: 'approved',
      };

      if (visibility === 'private') {
        const callerId = resolveOptionalUserId(req, jwtAccessSecret);
        if (!callerId || !mongoose.isValidObjectId(callerId)) {
          res.status(200).json({
            success: true,
            data: [],
            meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
          });
          return;
        }
        filter.visibility = 'private';
        filter.authorId = new mongoose.Types.ObjectId(callerId);
      } else if (visibility === 'free' || visibility === 'paid') {
        filter.visibility = visibility;
      } else {
        filter.visibility = { $in: ['free', 'paid'] };
      }

      const andClauses: Record<string, any>[] = [];
      if (category && category !== 'all') {
        andClauses.push({
          $or: [
            { category },
            { styleTags: category },
            { tags: category },
          ],
        });
      }
      if (search) {
        andClauses.push({
          $or: [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } },
            { audience: { $regex: search, $options: 'i' } },
            { tags: { $regex: search, $options: 'i' } },
            { styleTags: { $regex: search, $options: 'i' } },
          ],
        });
      }
      if (andClauses.length > 0) {
        filter.$and = andClauses;
      }

      const designs = await ReusableDesign.find(filter)
        .sort({ isOfficialTemplate: -1, templateKey: 1, useCount: -1, createdAt: -1 })
        .limit(100);
      res.status(200).json({
        success: true,
        data: designs,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: 'LIST_DESIGNS_ERROR', message: err.message },
      });
    }
  });

  // GET /api/v1/designs/mine — Authenticated author's contributed designs (including Private) + purchased designs
  router.get('/mine', authenticate(jwtAccessSecret), async (req: Request, res: Response): Promise<void> => {
    try {
      const authorId = new mongoose.Types.ObjectId(req.user!.id);
      const [contributed, purchases] = await Promise.all([
        ReusableDesign.find({ authorId }).sort({ createdAt: -1 }),
        DesignPurchase.find({ buyerId: authorId, status: 'paid' }).populate('designId'),
      ]);

      res.status(200).json({
        success: true,
        data: { contributed, purchases },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'MY_DESIGNS_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/designs/contribute — Publish a Reusable Design from an authorized portfolio (strictly separate from Showcase)
  router.post(
    '/contribute',
    authenticate(jwtAccessSecret),
    validateBody(ContributeDesignSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { portfolioId, title, slug, description, category, tags, visibility, priceInr, thumbnailUrl } = req.body;
        if (!mongoose.isValidObjectId(portfolioId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid portfolioId' } });
          return;
        }

        const portfolio = await Portfolio.findById(portfolioId);
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Source portfolio not found' } });
          return;
        }

        const ws = await Workspace.findById(portfolio.workspaceId);
        const role = ws?.getMemberRole(req.user!.id);
        if (!ws || !role || !can(role, 'portfolio:update')) {
          res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'You must be an owner or editor of this portfolio' } });
          return;
        }

        if (visibility === 'paid' && (!priceInr || priceInr <= 0)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_PRICE', message: 'Paid designs require a positive INR price' } });
          return;
        }

        const rawSlug = slug || normalizeSlug(title);
        const finalSlug = `${normalizeSlug(rawSlug) || 'design'}-${crypto.randomBytes(2).toString('hex')}`;

        // Deep-clone design structural layout (pages, navigation, theme) so future edits to source portfolio never alter the design
        const rawSource: any = typeof portfolio.toObject === 'function' ? portfolio.toObject() : portfolio;
        const plainSource: PortfolioDocument = {
          id: (rawSource._id ?? portfolio._id).toString(),
          schemaVersion: rawSource.schemaVersion ?? 1,
          ownerId: rawSource.ownerId?.toString?.() ?? String(rawSource.ownerId),
          workspaceId: rawSource.workspaceId?.toString?.() ?? String(rawSource.workspaceId),
          slug: rawSource.slug,
          title: rawSource.title,
          isPublished: false,
          settings: rawSource.settings ?? { allowSearchIndexing: true },
          seo: rawSource.seo ?? { metaTitle: '', metaDescription: '' },
          theme: rawSource.theme,
          navigation: rawSource.navigation ?? { showNavbar: true, sticky: true, links: [] },
          pages: Array.isArray(rawSource.pages) ? rawSource.pages : [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        const frozenClone = clonePortfolioDocument(plainSource, {
          slug: 'template-preview',
          generateId: (p) => `${p}-${crypto.randomUUID()}`,
        });

        const design = new ReusableDesign({
          title: title.trim(),
          slug: finalSlug,
          description: description.trim(),
          category,
          tags,
          thumbnailUrl: thumbnailUrl || '',
          authorId: new mongoose.Types.ObjectId(req.user!.id),
          authorName: req.user!.name,
          workspaceId: portfolio.workspaceId,
          visibility,
          priceInr: visibility === 'paid' ? priceInr : 0,
          platformFeePercent: 30,
          creatorSharePercent: 70,
          designSnapshot: {
            theme: frozenClone.theme,
            navigation: frozenClone.navigation,
            pages: frozenClone.pages,
          },
        });

        await design.save();

        res.status(201).json({
          success: true,
          data: design,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'CONTRIBUTE_DESIGN_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to contribute design' : err.message,
          },
        });
      }
    }
  );

  // POST /api/v1/designs/:designId/purchase-order — Initiate Razorpay payment for Paid Reusable Design (70% creator / 30% Pagecraft)
  router.post(
    '/:designId/purchase-order',
    authenticate(jwtAccessSecret),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const designId = String(req.params.designId);
        if (!mongoose.isValidObjectId(designId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid designId' } });
          return;
        }

        const design = await ReusableDesign.findById(designId);
        if (!design || design.moderationStatus !== 'approved') {
          res.status(404).json({ success: false, error: { code: 'DESIGN_NOT_FOUND', message: 'Design not found' } });
          return;
        }

        if (design.visibility !== 'paid' || design.priceInr <= 0) {
          res.status(400).json({ success: false, error: { code: 'NOT_PAID_DESIGN', message: 'Only paid designs require checkout' } });
          return;
        }

        const existingPaid = await DesignPurchase.findOne({
          designId: design._id,
          buyerId: new mongoose.Types.ObjectId(req.user!.id),
          status: 'paid',
        });
        if (existingPaid) {
          res.status(200).json({ success: true, data: { alreadyPurchased: true, purchase: existingPaid } });
          return;
        }

        const order = await createRazorpayOrder({
          amountInr: design.priceInr,
          receipt: `dsn_${design._id.toString().slice(-8)}_${Date.now().toString(36)}`,
          notes: { designId: design._id.toString(), buyerId: req.user!.id },
        });

        const { platformFeeInr, creatorShareInr } = calculateRevenueSplit(design.priceInr);

        const purchase = new DesignPurchase({
          designId: design._id,
          buyerId: new mongoose.Types.ObjectId(req.user!.id),
          creatorId: design.authorId,
          amountInr: design.priceInr,
          platformShareInr: platformFeeInr,
          creatorShareInr,
          razorpayOrderId: order.id,
          status: 'created',
        });
        await purchase.save();

        await new PaymentTransaction({
          userId: new mongoose.Types.ObjectId(req.user!.id),
          purpose: 'design_purchase',
          designId: design._id,
          amountInr: design.priceInr,
          razorpayOrderId: order.id,
          status: 'created',
        }).save();

        res.status(201).json({
          success: true,
          data: { order, purchase, keyId: process.env.RAZORPAY_KEY_ID },
        });
      } catch (err: any) {
        if (err instanceof ProviderNotConfiguredError) {
          res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
          return;
        }
        res.status(502).json({ success: false, error: { code: 'PAYMENT_ORDER_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/designs/:designId/verify-purchase — Verify HMAC-SHA256 Razorpay signature before unlocking
  router.post(
    '/:designId/verify-purchase',
    authenticate(jwtAccessSecret),
    validateBody(VerifyDesignPaymentSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
        const valid = verifyRazorpayPaymentSignature({
          orderId: razorpayOrderId,
          paymentId: razorpayPaymentId,
          signature: razorpaySignature,
        });

        if (!valid) {
          res.status(400).json({ success: false, error: { code: 'INVALID_PAYMENT_SIGNATURE', message: 'Payment signature verification failed' } });
          return;
        }

        const purchase = await DesignPurchase.findOneAndUpdate(
          { razorpayOrderId, buyerId: new mongoose.Types.ObjectId(req.user!.id) },
          { $set: { status: 'paid', razorpayPaymentId } },
          { new: true }
        );

        await PaymentTransaction.updateOne(
          { razorpayOrderId },
          { $set: { status: 'captured', razorpayPaymentId } }
        );

        res.status(200).json({ success: true, data: purchase });
      } catch (err: any) {
        if (err instanceof ProviderNotConfiguredError) {
          res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
          return;
        }
        res.status(500).json({ success: false, error: { code: 'VERIFY_PAYMENT_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/designs/:designId/apply — Instantiate an independent Portfolio copy from a Reusable Design
  router.post(
    '/:designId/apply',
    authenticate(jwtAccessSecret),
    validateBody(ApplyDesignSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const designId = String(req.params.designId);
        if (!mongoose.isValidObjectId(designId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid designId' } });
          return;
        }

        const design = await ReusableDesign.findById(designId);
        if (!design || design.moderationStatus !== 'approved') {
          res.status(404).json({ success: false, error: { code: 'DESIGN_NOT_FOUND', message: 'Reusable design not found' } });
          return;
        }

        if (design.visibility === 'private' && design.authorId.toString() !== req.user!.id) {
          res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Private design belongs to another creator' } });
          return;
        }

        if (design.visibility === 'paid' && design.authorId.toString() !== req.user!.id) {
          const paid = await DesignPurchase.findOne({
            designId: design._id,
            buyerId: new mongoose.Types.ObjectId(req.user!.id),
            status: 'paid',
          });
          if (!paid) {
            res.status(402).json({
              success: false,
              error: { code: 'PURCHASE_REQUIRED', message: 'This design must be purchased before it can be applied' },
            });
            return;
          }
        }

        const { workspaceId, slug, title } = req.body;
        if (!mongoose.isValidObjectId(workspaceId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid workspaceId' } });
          return;
        }

        const ws = await Workspace.findById(workspaceId);
        const role = ws?.getMemberRole(req.user!.id);
        if (!ws || !role || !can(role, 'portfolio:create')) {
          res.status(403).json({ success: false, error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Workspace portfolio creation permission required' } });
          return;
        }

        const slugCheck = validatePortfolioSlug(slug);
        if (!slugCheck.valid) {
          res.status(400).json({ success: false, error: { code: slugCheck.code || 'INVALID_SLUG', message: slugCheck.error || 'Invalid slug' } });
          return;
        }

        const existingSlug = await Portfolio.findBySlug(slugCheck.normalized);
        if (existingSlug) {
          res.status(409).json({ success: false, error: { code: 'SLUG_IN_USE', message: 'Slug already in use' } });
          return;
        }

        // Deep-clone design into an independent Portfolio (zero shared references to ReusableDesign)
        const syntheticSource: PortfolioDocument = {
          id: design._id.toString(),
          schemaVersion: 1,
          ownerId: req.user!.id,
          workspaceId,
          slug: slugCheck.normalized,
          title: title || design.title,
          isPublished: false,
          settings: { allowSearchIndexing: true },
          seo: { metaTitle: title || design.title, metaDescription: design.description },
          theme: design.designSnapshot.theme,
          navigation: design.designSnapshot.navigation,
          pages: design.designSnapshot.pages,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        const cloned = clonePortfolioDocument(syntheticSource, {
          slug: slugCheck.normalized,
          title: title || design.title,
          ownerId: req.user!.id,
          workspaceId,
          generateId: (prefix) => `${prefix}-${crypto.randomUUID()}`,
        });

        const newPortfolio = new Portfolio({
          schemaVersion: cloned.schemaVersion,
          ownerId: new mongoose.Types.ObjectId(req.user!.id),
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          slug: cloned.slug,
          title: cloned.title,
          isPublished: false,
          settings: cloned.settings,
          seo: cloned.seo,
          theme: cloned.theme,
          navigation: cloned.navigation,
          pages: cloned.pages,
        });

        await newPortfolio.save();
        await ReusableDesign.updateOne({ _id: design._id }, { $inc: { useCount: 1 } });

        res.status(201).json({
          success: true,
          data: newPortfolio,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'APPLY_DESIGN_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/designs/:designId/apply-to-portfolio/:portfolioId — Apply template as an independent copy onto an existing portfolio (explicit overwrite confirmation required)
  router.post(
    '/:designId/apply-to-portfolio/:portfolioId',
    authenticate(jwtAccessSecret),
    validateBody(ApplyToExistingPortfolioSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const designId = String(req.params.designId);
        const portfolioId = String(req.params.portfolioId);
        if (!mongoose.isValidObjectId(designId) || !mongoose.isValidObjectId(portfolioId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid designId or portfolioId' } });
          return;
        }

        const [design, portfolio] = await Promise.all([
          ReusableDesign.findById(designId),
          Portfolio.findById(portfolioId),
        ]);

        if (!design || design.moderationStatus !== 'approved') {
          res.status(404).json({ success: false, error: { code: 'DESIGN_NOT_FOUND', message: 'Reusable design not found' } });
          return;
        }
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Target portfolio not found' } });
          return;
        }

        const ws = await Workspace.findById(portfolio.workspaceId);
        const role = ws?.getMemberRole(req.user!.id);
        if (!ws || !role || !can(role, 'portfolio:update')) {
          res.status(403).json({
            success: false,
            error: { code: 'INSUFFICIENT_PERMISSIONS', message: 'Workspace editor or owner permission required to update this portfolio' },
          });
          return;
        }

        if (design.visibility === 'private' && design.authorId.toString() !== req.user!.id) {
          res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Private design belongs to another creator' } });
          return;
        }

        if (design.visibility === 'paid' && design.authorId.toString() !== req.user!.id) {
          const paid = await DesignPurchase.findOne({
            designId: design._id,
            buyerId: new mongoose.Types.ObjectId(req.user!.id),
            status: 'paid',
          });
          if (!paid) {
            res.status(402).json({
              success: false,
              error: { code: 'PURCHASE_REQUIRED', message: 'This design must be purchased before it can be applied' },
            });
            return;
          }
        }

        // Preserve safety checkpoint before overwriting existing portfolio layout
        await recordPortfolioSnapshot(
          portfolio,
          req.user!.id,
          `Before applying "${design.title}"`,
          'manual'
        );

        const syntheticSource: PortfolioDocument = {
          id: design._id.toString(),
          schemaVersion: 1,
          ownerId: portfolio.ownerId.toString(),
          workspaceId: portfolio.workspaceId.toString(),
          slug: portfolio.slug,
          title: portfolio.title,
          isPublished: Boolean(portfolio.isPublished),
          settings: portfolio.settings ?? { allowSearchIndexing: true },
          seo: portfolio.seo ?? { metaTitle: portfolio.title, metaDescription: '' },
          theme: design.designSnapshot.theme,
          navigation: design.designSnapshot.navigation,
          pages: design.designSnapshot.pages,
          createdAt: portfolio.createdAt.toISOString(),
          updatedAt: new Date().toISOString(),
        };

        const cloned = clonePortfolioDocument(syntheticSource, {
          slug: portfolio.slug,
          title: portfolio.title,
          ownerId: portfolio.ownerId.toString(),
          workspaceId: portfolio.workspaceId.toString(),
          generateId: (prefix) => `${prefix}-${crypto.randomUUID()}`,
        });

        portfolio.theme = cloned.theme;
        portfolio.navigation = cloned.navigation;
        portfolio.pages = cloned.pages;
        portfolio.markModified('theme');
        portfolio.markModified('navigation');
        portfolio.markModified('pages');
        await portfolio.save();

        await ReusableDesign.updateOne({ _id: design._id }, { $inc: { useCount: 1 } });

        res.status(200).json({
          success: true,
          data: portfolio,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'APPLY_EXISTING_ERROR', message: err.message } });
      }
    }
  );

  // GET /api/v1/designs/:designId — Fetch single design preview & metadata cleanly
  router.get('/:designId', async (req: Request, res: Response): Promise<void> => {
    try {
      const designId = String(req.params.designId);
      if (!mongoose.isValidObjectId(designId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid designId' } });
        return;
      }

      const design = await ReusableDesign.findById(designId);
      if (!design || design.moderationStatus !== 'approved') {
        res.status(404).json({ success: false, error: { code: 'DESIGN_NOT_FOUND', message: 'Reusable design not found' } });
        return;
      }

      if (design.visibility === 'private') {
        const callerId = resolveOptionalUserId(req, jwtAccessSecret);
        if (!callerId || design.authorId.toString() !== callerId) {
          res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Private design belongs to another creator' } });
          return;
        }
      }

      res.status(200).json({
        success: true,
        data: design,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'GET_DESIGN_ERROR', message: err.message } });
    }
  });

  return router;
}
