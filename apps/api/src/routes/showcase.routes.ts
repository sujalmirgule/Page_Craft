import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { Portfolio } from '../models/Portfolio.js';
import { PublishedSite } from '../models/PublishedSite.js';
import { Workspace } from '../models/Workspace.js';
import { ShowcaseEntry } from '../models/ShowcaseEntry.js';
import { ShowcaseLike, ShowcaseRating, ShowcaseComment } from '../models/ShowcaseInteraction.js';
import { createUserNotification } from '../services/notifications.js';
import { can } from '@pagecraft/permissions';

import { SafeMediaUrlSchema } from '@pagecraft/validation';

const SubmitShowcaseSchema = z.object({
  portfolioId: z.string().min(1),
  title: z.string().min(2).max(120).optional(),
  summary: z.string().min(10).max(500),
  category: z.enum(['software-engineer', 'designer', 'product-manager', 'student', 'other']),
  tags: z.array(z.string().max(30)).max(8).default([]),
  thumbnailUrl: SafeMediaUrlSchema.optional().or(z.literal('')),
});

const RateShowcaseSchema = z.object({
  rating: z.number().int().min(1).max(5),
});

const CommentShowcaseSchema = z.object({
  body: z.string().min(1).max(1000),
});

export function createShowcaseRouter(jwtAccessSecret: string): Router {
  const router = Router();

  // GET /api/v1/showcase — Public showcase feed of published portfolios (separate from Reusable Designs)
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
      const featured = typeof req.query.featured === 'string' ? req.query.featured : undefined;

      const activePortfolioIds = await PublishedSite.distinct('portfolioId', { isActive: true });
      const filter: Record<string, any> = {
        moderationStatus: 'approved',
        portfolioId: { $in: activePortfolioIds },
      };
      if (category && category !== 'all') filter.category = category;
      if (featured === 'true') filter.isFeatured = true;
      if (search) {
        filter.$or = [
          { title: { $regex: search, $options: 'i' } },
          { summary: { $regex: search, $options: 'i' } },
          { tags: { $regex: search, $options: 'i' } },
          { authorName: { $regex: search, $options: 'i' } },
        ];
      }

      const sortSpec: Record<string, 1 | -1> =
        sort === 'popular'
          ? { likesCount: -1, createdAt: -1 }
          : sort === 'rated'
            ? { averageRating: -1, ratingsCount: -1 }
            : sort === 'recent'
              ? { createdAt: -1 }
              : { isFeatured: -1, likesCount: -1, createdAt: -1 };

      const entries = await ShowcaseEntry.find(filter).sort(sortSpec).limit(100);

      res.status(200).json({
        success: true,
        data: entries,
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'SHOWCASE_LIST_ERROR', message: err.message } });
    }
  });

  // GET /api/v1/showcase/:entryId — Detailed showcase entry, active snapshot preview & approved comments
  router.get('/:entryId', async (req: Request, res: Response): Promise<void> => {
    try {
      const entryId = String(req.params.entryId);
      if (!mongoose.isValidObjectId(entryId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid showcase entryId' } });
        return;
      }

      const entry = await ShowcaseEntry.findById(entryId);
      if (!entry || entry.moderationStatus !== 'approved') {
        res.status(404).json({ success: false, error: { code: 'SHOWCASE_NOT_FOUND', message: 'Showcase entry not found' } });
        return;
      }

      const [comments, published] = await Promise.all([
        ShowcaseComment.find({
          entryId: entry._id,
          moderationStatus: 'approved',
        })
          .sort({ createdAt: -1 })
          .limit(100),
        PublishedSite.findOne(
          entry.publishedSiteId
            ? { _id: entry.publishedSiteId, isActive: true }
            : { portfolioId: entry.portfolioId, isActive: true }
        ),
      ]);

      if (!published) {
        res.status(404).json({
          success: false,
          error: { code: 'SHOWCASE_NOT_FOUND', message: 'Published portfolio snapshot is no longer active' },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: { entry, comments, snapshot: published.snapshot },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'SHOWCASE_DETAIL_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/showcase/submit — Submit an active published portfolio to the Showcase gallery
  router.post(
    '/submit',
    authenticate(jwtAccessSecret),
    validateBody(SubmitShowcaseSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { portfolioId, title, summary, category, tags, thumbnailUrl } = req.body;
        if (!mongoose.isValidObjectId(portfolioId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid portfolioId' } });
          return;
        }

        const portfolio = await Portfolio.findById(portfolioId);
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const ws = await Workspace.findById(portfolio.workspaceId);
        const role = ws?.getMemberRole(req.user!.id);
        if (!ws || !role || !can(role, 'portfolio:publish')) {
          res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Permission denied to publish to Showcase' } });
          return;
        }

        const published = await PublishedSite.findOne({ portfolioId: portfolio._id, isActive: true });
        if (!published || !portfolio.isPublished) {
          res.status(400).json({
            success: false,
            error: {
              code: 'PORTFOLIO_NOT_PUBLISHED',
              message: 'Only actively published portfolios can be submitted to the Showcase gallery.',
            },
          });
          return;
        }

        const entry = await ShowcaseEntry.findOneAndUpdate(
          { portfolioId: portfolio._id },
          {
            $set: {
              publishedSiteId: published._id,
              authorId: new mongoose.Types.ObjectId(req.user!.id),
              authorName: req.user!.name,
              slug: portfolio.slug,
              title: (title || portfolio.title).trim(),
              summary: summary.trim(),
              category,
              tags,
              thumbnailUrl: thumbnailUrl || '',
            },
          },
          { upsert: true, new: true }
        );

        res.status(201).json({
          success: true,
          data: entry,
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'SHOWCASE_SUBMIT_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/showcase/:entryId/like — Toggle like on showcase entry
  router.post(
    '/:entryId/like',
    authenticate(jwtAccessSecret),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const entryId = String(req.params.entryId);
        if (!mongoose.isValidObjectId(entryId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid entryId' } });
          return;
        }

        const entry = await ShowcaseEntry.findById(entryId);
        if (!entry || entry.moderationStatus !== 'approved') {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Showcase entry not found' } });
          return;
        }

        const userObjId = new mongoose.Types.ObjectId(req.user!.id);
        const existing = await ShowcaseLike.findOne({ entryId: entry._id, userId: userObjId });

        let liked: boolean;
        if (existing) {
          await ShowcaseLike.findByIdAndDelete(existing._id);
          entry.likesCount = Math.max(0, entry.likesCount - 1);
          liked = false;
        } else {
          await new ShowcaseLike({ entryId: entry._id, userId: userObjId }).save();
          entry.likesCount += 1;
          liked = true;
          if (entry.authorId.toString() !== req.user!.id) {
            await createUserNotification({
              userId: entry.authorId,
              type: 'showcase_interaction',
              title: 'New Showcase Like',
              message: `${req.user!.name} liked your showcase portfolio "${entry.title}".`,
              linkUrl: `/showcase`,
            });
          }
        }

        await entry.save();
        res.status(200).json({ success: true, data: { liked, likesCount: entry.likesCount } });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'SHOWCASE_LIKE_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/showcase/:entryId/rate — Upsert 1–5 star rating
  router.post(
    '/:entryId/rate',
    authenticate(jwtAccessSecret),
    validateBody(RateShowcaseSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const entryId = String(req.params.entryId);
        if (!mongoose.isValidObjectId(entryId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid entryId' } });
          return;
        }

        const entry = await ShowcaseEntry.findById(entryId);
        if (!entry || entry.moderationStatus !== 'approved') {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Showcase entry not found' } });
          return;
        }

        const userObjId = new mongoose.Types.ObjectId(req.user!.id);
        const ratingValue = req.body.rating;

        const existing = await ShowcaseRating.findOne({ entryId: entry._id, userId: userObjId });
        if (existing) {
          const delta = ratingValue - existing.rating;
          existing.rating = ratingValue;
          await existing.save();
          entry.ratingSum = Math.max(0, entry.ratingSum + delta);
        } else {
          await new ShowcaseRating({ entryId: entry._id, userId: userObjId, rating: ratingValue }).save();
          entry.ratingsCount += 1;
          entry.ratingSum += ratingValue;
        }

        entry.averageRating = entry.ratingsCount > 0 ? Number((entry.ratingSum / entry.ratingsCount).toFixed(2)) : 0;
        await entry.save();

        res.status(200).json({
          success: true,
          data: { rating: ratingValue, averageRating: entry.averageRating, ratingsCount: entry.ratingsCount },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'SHOWCASE_RATE_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/showcase/:entryId/comments — Add authenticated comment
  router.post(
    '/:entryId/comments',
    authenticate(jwtAccessSecret),
    validateBody(CommentShowcaseSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const entryId = String(req.params.entryId);
        if (!mongoose.isValidObjectId(entryId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid entryId' } });
          return;
        }

        const entry = await ShowcaseEntry.findById(entryId);
        if (!entry || entry.moderationStatus !== 'approved') {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Showcase entry not found' } });
          return;
        }

        const comment = new ShowcaseComment({
          entryId: entry._id,
          authorId: new mongoose.Types.ObjectId(req.user!.id),
          authorName: req.user!.name,
          body: req.body.body.trim(),
        });
        await comment.save();

        entry.commentsCount += 1;
        await entry.save();

        if (entry.authorId.toString() !== req.user!.id) {
          await createUserNotification({
            userId: entry.authorId,
            type: 'showcase_interaction',
            title: 'New Showcase Comment',
            message: `${req.user!.name} commented on "${entry.title}".`,
            linkUrl: `/showcase`,
          });
        }

        res.status(201).json({ success: true, data: comment });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'SHOWCASE_COMMENT_ERROR', message: err.message } });
      }
    }
  );

  return router;
}
