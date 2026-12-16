import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { requirePortfolioAccess } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { User } from '../models/User.js';
import { createDefaultBlock } from '@pagecraft/schema';
import { fetchGitHubRepositories, mapGitHubReposToProjectItems } from '../services/github.js';
import type { ProjectsBlock } from '@pagecraft/types';

const ImportProjectsSchema = z.object({
  pageId: z.string().min(1),
  blockId: z.string().optional(),
  username: z.string().min(1).max(60).optional(),
  repos: z
    .array(
      z.object({
        id: z.number(),
        name: z.string().min(1),
        fullName: z.string().min(1),
        description: z.string().default(''),
        htmlUrl: z.string().url(),
        homepageUrl: z.string().url().optional(),
        language: z.string().optional(),
        topics: z.array(z.string()).default([]),
        stargazersCount: z.number().default(0),
        forksCount: z.number().default(0),
        updatedAt: z.string().default(() => new Date().toISOString()),
      })
    )
    .min(1)
    .max(20),
});

export function createGitHubRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/github/repos?username=... — Fetch real GitHub repositories cleanly
  router.get('/repos', async (req: Request, res: Response): Promise<void> => {
    try {
      const requestedUsername = typeof req.query.username === 'string' ? req.query.username.trim() : undefined;
      const userWithToken = await User.findById(req.user!.id).select('+githubAccessToken');

      const repos = await fetchGitHubRepositories({
        username: requestedUsername || userWithToken?.githubUsername,
        accessToken: requestedUsername ? undefined : userWithToken?.githubAccessToken,
      });

      res.status(200).json({
        success: true,
        data: {
          connectedUsername: userWithToken?.githubUsername || null,
          repos,
        },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      const msg = err instanceof Error ? err.message : 'GitHub lookup failed';
      const status = msg.startsWith('GITHUB_USERNAME_REQUIRED:')
        ? 400
        : msg.startsWith('GITHUB_USER_NOT_FOUND:')
          ? 404
          : 502;
      res.status(status).json({
        success: false,
        error: { code: 'GITHUB_FETCH_ERROR', message: msg },
      });
    }
  });

  // POST /api/v1/github/portfolios/:portfolioId/import-projects — Import selected GitHub repos into Projects block
  router.post(
    '/portfolios/:portfolioId/import-projects',
    requirePortfolioAccess('portfolio:update'),
    validateBody(ImportProjectsSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio;
        if (!portfolio) {
          res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
          return;
        }

        const { pageId, blockId, repos } = req.body;
        const page = portfolio.pages.find((p) => p.id === pageId);
        if (!page) {
          res.status(404).json({ success: false, error: { code: 'PAGE_NOT_FOUND', message: 'Page not found' } });
          return;
        }

        const projectItems = mapGitHubReposToProjectItems(repos);

        let targetBlock: ProjectsBlock | undefined;
        if (blockId) {
          const found = page.blocks.find((b) => b.id === blockId && b.type === 'projects');
          if (!found) {
            res.status(404).json({ success: false, error: { code: 'BLOCK_NOT_FOUND', message: 'Target projects block not found' } });
            return;
          }
          targetBlock = found as ProjectsBlock;
        } else {
          targetBlock = page.blocks.find((b) => b.type === 'projects') as ProjectsBlock | undefined;
        }

        if (!targetBlock) {
          targetBlock = createDefaultBlock('projects', `block-${crypto.randomUUID()}`, page.blocks.length) as ProjectsBlock;
          targetBlock.content.projectsList = projectItems;
          page.blocks.push(targetBlock);
        } else {
          const existingIds = new Set(targetBlock.content.projectsList.map((i) => i.id));
          const dedupedNew = projectItems.filter((item) => !existingIds.has(item.id));
          targetBlock.content.projectsList.push(...dedupedNew);
        }

        portfolio.markModified('pages');
        await portfolio.save();

        res.status(200).json({
          success: true,
          data: {
            importedCount: projectItems.length,
            block: targetBlock,
            portfolio,
          },
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: {
            code: 'GITHUB_IMPORT_ERROR',
            message: process.env.NODE_ENV === 'production' ? 'Failed to import GitHub projects' : err.message,
          },
        });
      }
    }
  );

  return router;
}
