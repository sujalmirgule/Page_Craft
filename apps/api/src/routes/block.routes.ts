import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { requirePortfolioAccess } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import {
  BlockCreateValidator,
  BlockUpdateValidator,
  BlockReorderValidator,
  BlockSchemaValidator,
} from '@pagecraft/validation';
import { createDefaultBlock } from '@pagecraft/schema';
import {
  insertBlockInPage,
  updateBlockInPage,
  removeBlockFromPage,
  reorderBlocks,
  reorderBlocksByIds,
  findBlock,
} from '@pagecraft/document-engine';
import type { BlockSchema, PageSchema } from '@pagecraft/types';
import type { IPortfolioDocument } from '../models/Portfolio.js';

function sendError(res: Response, status: number, code: string, message: string, details?: any): void {
  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
    meta: {
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    },
  });
}

function sendInternalError(res: Response, code: string, err: unknown, fallbackMessage: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  const message = !isProd && err instanceof Error ? err.message : fallbackMessage;
  sendError(res, 500, code, message);
}

function getParam(req: Request, key: string): string {
  const raw = req.params[key];
  return Array.isArray(raw) ? raw[0] : String(raw ?? '');
}

function toPlainPage(page: any): PageSchema {
  return typeof page?.toObject === 'function' ? page.toObject() : { ...page, blocks: [...(page?.blocks || [])] };
}

function resolvePageOr404(
  portfolio: IPortfolioDocument,
  pageId: string,
  res: Response
): { index: number; page: PageSchema } | null {
  const index = portfolio.pages.findIndex((p) => p.id === pageId);
  if (index === -1) {
    sendError(res, 404, 'PAGE_NOT_FOUND', `Page '${pageId}' not found in this portfolio`);
    return null;
  }
  return { index, page: toPlainPage(portfolio.pages[index]) };
}

function resolveBlockOr404(
  page: PageSchema,
  pageId: string,
  blockId: string,
  res: Response
): BlockSchema | null {
  const block = findBlock(page, blockId);
  if (!block) {
    sendError(res, 404, 'BLOCK_NOT_FOUND', `Block '${blockId}' not found on page '${pageId}'`);
    return null;
  }
  return block;
}

export function registerBlockRoutes(router: Router): void {
  // ----------------------------------------------------
  // GET /api/v1/portfolios/:portfolioId/pages/:pageId/blocks — List blocks on page
  // ----------------------------------------------------
  router.get(
    '/:portfolioId/pages/:pageId/blocks',
    requirePortfolioAccess('portfolio:read'),
    (req: Request, res: Response): void => {
      const pageId = getParam(req, 'pageId');
      const resolved = resolvePageOr404(req.portfolio!, pageId, res);
      if (!resolved) return;

      const sortedBlocks = [...resolved.page.blocks].sort((a, b) => a.order - b.order);

      res.status(200).json({
        success: true,
        data: sortedBlocks,
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    }
  );

  // ----------------------------------------------------
  // POST /api/v1/portfolios/:portfolioId/pages/:pageId/blocks — Create block
  // ----------------------------------------------------
  router.post(
    '/:portfolioId/pages/:pageId/blocks',
    requirePortfolioAccess('portfolio:update'),
    validateBody(BlockCreateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio!;
        const pageId = getParam(req, 'pageId');
        const resolved = resolvePageOr404(portfolio, pageId, res);
        if (!resolved) return;

        const { type, content, padding, hidden, styles, responsive, visibility, elementStyles, position } = req.body;

        if (typeof position === 'number' && (position < 0 || position > resolved.page.blocks.length)) {
          sendError(
            res,
            400,
            'INVALID_POSITION',
            `Insert position ${position} is out of bounds for page with ${resolved.page.blocks.length} blocks`
          );
          return;
        }

        const blockId = `block-${crypto.randomUUID()}`;
        const defaultBlock = createDefaultBlock(type, blockId, resolved.page.blocks.length);

        const candidateBlock: Record<string, any> = {
          id: blockId,
          type,
          order: typeof position === 'number' ? position : resolved.page.blocks.length,
          padding: padding ?? defaultBlock.padding,
          hidden: hidden ?? false,
          content: content !== undefined ? content : defaultBlock.content,
        };

        if (styles !== undefined) candidateBlock.styles = styles;
        if (responsive !== undefined) candidateBlock.responsive = responsive;
        if (visibility !== undefined) candidateBlock.visibility = visibility;
        if (elementStyles !== undefined) candidateBlock.elementStyles = elementStyles;

        const parsed = BlockSchemaValidator.safeParse(candidateBlock);
        if (!parsed.success) {
          const issues = parsed.error.issues.map((i) => ({
            field: i.path.join('.'),
            message: i.message,
          }));
          sendError(res, 400, 'VALIDATION_ERROR', issues[0]?.message || 'Invalid block payload', issues);
          return;
        }

        const updatedPage = insertBlockInPage(resolved.page, parsed.data as BlockSchema, position);
        portfolio.pages[resolved.index].blocks = updatedPage.blocks;
        portfolio.markModified('pages');
        await portfolio.save();

        const created = findBlock(updatedPage, blockId);

        res.status(201).json({
          success: true,
          data: created,
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
      } catch (err) {
        sendInternalError(res, 'CREATE_BLOCK_ERROR', err, 'Failed to create block');
      }
    }
  );

  // ----------------------------------------------------
  // POST & PUT /api/v1/portfolios/:portfolioId/pages/:pageId/blocks/reorder
  // Registered before :blockId routes to prevent parameter shadowing
  // ----------------------------------------------------
  const handleBlockReorder = async (req: Request, res: Response): Promise<void> => {
    try {
      const portfolio = req.portfolio!;
      const pageId = getParam(req, 'pageId');
      const resolved = resolvePageOr404(portfolio, pageId, res);
      if (!resolved) return;

      const { blockIds, startIndex, endIndex } = req.body;
      let reorderedBlocks: BlockSchema[];

      if (Array.isArray(blockIds)) {
        try {
          reorderedBlocks = reorderBlocksByIds(resolved.page.blocks, blockIds);
        } catch (orderErr: any) {
          const msg = String(orderErr?.message || 'Invalid reorder payload');
          const [code, ...rest] = msg.split(': ');
          sendError(res, 400, code || 'INVALID_ORDER_PAYLOAD', rest.join(': ') || msg);
          return;
        }
      } else {
        const count = resolved.page.blocks.length;
        if (
          typeof startIndex !== 'number' ||
          typeof endIndex !== 'number' ||
          startIndex < 0 ||
          startIndex >= count ||
          endIndex < 0 ||
          endIndex >= count
        ) {
          sendError(res, 400, 'INVALID_ORDER_PAYLOAD', 'startIndex and endIndex must be within existing blocks bounds');
          return;
        }
        reorderedBlocks = reorderBlocks(resolved.page.blocks, startIndex, endIndex);
      }

      portfolio.pages[resolved.index].blocks = reorderedBlocks;
      portfolio.markModified('pages');
      await portfolio.save();

      res.status(200).json({
        success: true,
        data: reorderedBlocks,
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    } catch (err) {
      sendInternalError(res, 'REORDER_BLOCKS_ERROR', err, 'Failed to reorder blocks');
    }
  };

  router.post(
    '/:portfolioId/pages/:pageId/blocks/reorder',
    requirePortfolioAccess('portfolio:update'),
    validateBody(BlockReorderValidator),
    handleBlockReorder
  );

  router.put(
    '/:portfolioId/pages/:pageId/blocks/reorder',
    requirePortfolioAccess('portfolio:update'),
    validateBody(BlockReorderValidator),
    handleBlockReorder
  );

  // ----------------------------------------------------
  // GET /api/v1/portfolios/:portfolioId/pages/:pageId/blocks/:blockId — Read block
  // ----------------------------------------------------
  router.get(
    '/:portfolioId/pages/:pageId/blocks/:blockId',
    requirePortfolioAccess('portfolio:read'),
    (req: Request, res: Response): void => {
      const pageId = getParam(req, 'pageId');
      const blockId = getParam(req, 'blockId');
      const resolved = resolvePageOr404(req.portfolio!, pageId, res);
      if (!resolved) return;

      const block = resolveBlockOr404(resolved.page, pageId, blockId, res);
      if (!block) return;

      res.status(200).json({
        success: true,
        data: block,
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    }
  );

  // ----------------------------------------------------
  // PATCH /api/v1/portfolios/:portfolioId/pages/:pageId/blocks/:blockId — Update block
  // ----------------------------------------------------
  router.patch(
    '/:portfolioId/pages/:pageId/blocks/:blockId',
    requirePortfolioAccess('portfolio:update'),
    validateBody(BlockUpdateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio!;
        const pageId = getParam(req, 'pageId');
        const blockId = getParam(req, 'blockId');
        const resolved = resolvePageOr404(portfolio, pageId, res);
        if (!resolved) return;

        const existingBlock = resolveBlockOr404(resolved.page, pageId, blockId, res);
        if (!existingBlock) return;

        const { content, padding, hidden, styles, responsive, visibility, elementStyles } = req.body;
        const candidateBlock: Record<string, any> = {
          ...existingBlock,
          padding: padding ? { ...existingBlock.padding, ...padding } : existingBlock.padding,
          hidden: hidden !== undefined ? Boolean(hidden) : existingBlock.hidden,
          content: content ? { ...(existingBlock.content as Record<string, any>), ...content } : existingBlock.content,
        };

        if (styles !== undefined) {
          candidateBlock.styles = { ...(existingBlock.styles || {}), ...styles };
        }
        if (responsive !== undefined) {
          candidateBlock.responsive = { ...(existingBlock.responsive || {}), ...responsive };
        }
        if (visibility !== undefined) {
          candidateBlock.visibility = { ...(existingBlock.visibility || {}), ...visibility };
        }
        if (elementStyles !== undefined) {
          candidateBlock.elementStyles = elementStyles;
        }

        const parsed = BlockSchemaValidator.safeParse(candidateBlock);
        if (!parsed.success) {
          const issues = parsed.error.issues.map((i) => ({
            field: i.path.join('.'),
            message: i.message,
          }));
          sendError(res, 400, 'VALIDATION_ERROR', issues[0]?.message || 'Invalid block update payload', issues);
          return;
        }

        const updatedPage = updateBlockInPage(resolved.page, blockId, () => parsed.data as BlockSchema);
        portfolio.pages[resolved.index].blocks = updatedPage.blocks;
        portfolio.markModified('pages');
        await portfolio.save();

        res.status(200).json({
          success: true,
          data: parsed.data,
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
      } catch (err) {
        sendInternalError(res, 'UPDATE_BLOCK_ERROR', err, 'Failed to update block');
      }
    }
  );

  // ----------------------------------------------------
  // DELETE /api/v1/portfolios/:portfolioId/pages/:pageId/blocks/:blockId — Delete block
  // ----------------------------------------------------
  router.delete(
    '/:portfolioId/pages/:pageId/blocks/:blockId',
    requirePortfolioAccess('portfolio:update'),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const portfolio = req.portfolio!;
        const pageId = getParam(req, 'pageId');
        const blockId = getParam(req, 'blockId');
        const resolved = resolvePageOr404(portfolio, pageId, res);
        if (!resolved) return;

        const existingBlock = resolveBlockOr404(resolved.page, pageId, blockId, res);
        if (!existingBlock) return;

        const updatedPage = removeBlockFromPage(resolved.page, blockId);
        portfolio.pages[resolved.index].blocks = updatedPage.blocks;
        portfolio.markModified('pages');
        await portfolio.save();

        res.status(200).json({
          success: true,
          data: {
            id: blockId,
            pageId,
            remainingCount: updatedPage.blocks.length,
            message: 'Block deleted successfully',
          },
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
      } catch (err) {
        sendInternalError(res, 'DELETE_BLOCK_ERROR', err, 'Failed to delete block');
      }
    }
  );
}
