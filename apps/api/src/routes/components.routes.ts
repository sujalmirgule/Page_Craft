import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import {
  CustomComponentCreateValidator,
  CustomComponentUpdateValidator,
} from '@pagecraft/validation';
import { CustomComponent, type ICustomComponentDocument } from '../models/CustomComponent.js';

function serializeComponent(doc: ICustomComponentDocument) {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId.toString(),
    name: doc.name,
    description: doc.description || '',
    category: doc.category || 'General',
    schemaVersion: doc.schemaVersion || 1,
    favorite: Boolean(doc.favorite),
    elements: doc.elements || [],
    defaultStyles: doc.defaultStyles || {},
    previewSummary: doc.previewSummary || `${doc.elements?.length || 0} elements`,
    createdAt: doc.createdAt?.toISOString?.() || new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() || new Date().toISOString(),
  };
}

export function createComponentsRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/components — Personal reusable component library
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
      const favorite = req.query.favorite === 'true';

      const filter: Record<string, any> = { ownerId: req.user!.id };
      if (category && category !== 'all') filter.category = category;
      if (favorite) filter.favorite = true;
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { category: { $regex: search, $options: 'i' } },
        ];
      }

      const items = await CustomComponent.find(filter).sort({ favorite: -1, updatedAt: -1 });
      res.status(200).json({
        success: true,
        data: items.map(serializeComponent),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'COMPONENT_LIST_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/components — Save validated component tree to personal library
  router.post(
    '/',
    validateBody(CustomComponentCreateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const comp = await CustomComponent.create({
          ownerId: req.user!.id,
          name: req.body.name,
          description: req.body.description || '',
          category: req.body.category || 'General',
          favorite: Boolean(req.body.favorite),
          schemaVersion: 1,
          elements: req.body.elements,
          defaultStyles: req.body.defaultStyles || {},
          previewSummary: req.body.previewSummary || `${req.body.elements.length} element(s)`,
        });

        res.status(201).json({
          success: true,
          data: serializeComponent(comp),
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'COMPONENT_CREATE_ERROR', message: err.message } });
      }
    }
  );

  // PATCH /api/v1/components/:componentId — Update personal component (never mutates existing inserted portfolio copies)
  router.patch(
    '/:componentId',
    validateBody(CustomComponentUpdateValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const componentId = String(req.params.componentId);
        if (!mongoose.isValidObjectId(componentId)) {
          res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid componentId' } });
          return;
        }
        const comp = await CustomComponent.findOne({ _id: componentId, ownerId: req.user!.id });
        if (!comp) {
          res.status(404).json({ success: false, error: { code: 'COMPONENT_NOT_FOUND', message: 'Component not found' } });
          return;
        }

        if (req.body.name !== undefined) comp.name = req.body.name;
        if (req.body.description !== undefined) comp.description = req.body.description;
        if (req.body.category !== undefined) comp.category = req.body.category;
        if (req.body.favorite !== undefined) comp.favorite = Boolean(req.body.favorite);
        if (Array.isArray(req.body.elements)) {
          comp.elements = req.body.elements;
          comp.previewSummary = `${req.body.elements.length} element(s)`;
          comp.markModified('elements');
        }
        if (req.body.defaultStyles) {
          comp.defaultStyles = req.body.defaultStyles;
          comp.markModified('defaultStyles');
        }
        await comp.save();

        res.status(200).json({
          success: true,
          data: serializeComponent(comp),
          meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
        });
      } catch (err: any) {
        res.status(500).json({ success: false, error: { code: 'COMPONENT_UPDATE_ERROR', message: err.message } });
      }
    }
  );

  // POST /api/v1/components/:componentId/duplicate — Duplicate library component cleanly
  router.post('/:componentId/duplicate', async (req: Request, res: Response): Promise<void> => {
    try {
      const componentId = String(req.params.componentId);
      if (!mongoose.isValidObjectId(componentId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid componentId' } });
        return;
      }
      const source = await CustomComponent.findOne({ _id: componentId, ownerId: req.user!.id });
      if (!source) {
        res.status(404).json({ success: false, error: { code: 'COMPONENT_NOT_FOUND', message: 'Component not found' } });
        return;
      }

      const clone = await CustomComponent.create({
        ownerId: req.user!.id,
        name: `${source.name} (Copy)`,
        description: source.description,
        category: source.category,
        favorite: false,
        schemaVersion: source.schemaVersion,
        elements: JSON.parse(JSON.stringify(source.elements)),
        defaultStyles: source.defaultStyles ? JSON.parse(JSON.stringify(source.defaultStyles)) : {},
        previewSummary: source.previewSummary,
      });

      res.status(201).json({
        success: true,
        data: serializeComponent(clone),
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'COMPONENT_DUPLICATE_ERROR', message: err.message } });
    }
  });

  // DELETE /api/v1/components/:componentId — Safe delete (inserted instances in portfolios remain self-contained)
  router.delete('/:componentId', async (req: Request, res: Response): Promise<void> => {
    try {
      const componentId = String(req.params.componentId);
      if (!mongoose.isValidObjectId(componentId)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid componentId' } });
        return;
      }
      const deleted = await CustomComponent.findOneAndDelete({ _id: componentId, ownerId: req.user!.id });
      if (!deleted) {
        res.status(404).json({ success: false, error: { code: 'COMPONENT_NOT_FOUND', message: 'Component not found' } });
        return;
      }
      res.status(200).json({ success: true, data: { deleted: true } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'COMPONENT_DELETE_ERROR', message: err.message } });
    }
  });

  return router;
}
