import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/authenticate.js';
import { Notification } from '../models/Notification.js';

export function createNotificationsRouter(jwtAccessSecret: string): Router {
  const router = Router();
  router.use(authenticate(jwtAccessSecret));

  // GET /api/v1/notifications
  router.get('/', async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = new mongoose.Types.ObjectId(req.user!.id);
      const [items, unreadCount] = await Promise.all([
        Notification.find({ userId }).sort({ createdAt: -1 }).limit(50),
        Notification.countDocuments({ userId, read: false }),
      ]);

      res.status(200).json({
        success: true,
        data: { items, unreadCount },
        meta: { timestamp: new Date().toISOString(), version: '1.0.0' },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'NOTIFICATIONS_ERROR', message: err.message } });
    }
  });

  // PATCH /api/v1/notifications/:id/read
  router.patch('/:id/read', async (req: Request, res: Response): Promise<void> => {
    try {
      const id = String(req.params.id);
      if (!mongoose.isValidObjectId(id)) {
        res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid notification ID' } });
        return;
      }
      const updated = await Notification.findOneAndUpdate(
        { _id: id, userId: new mongoose.Types.ObjectId(req.user!.id) },
        { $set: { read: true } },
        { new: true }
      );
      res.status(200).json({ success: true, data: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'NOTIFICATIONS_READ_ERROR', message: err.message } });
    }
  });

  // POST /api/v1/notifications/read-all
  router.post('/read-all', async (req: Request, res: Response): Promise<void> => {
    try {
      await Notification.updateMany(
        { userId: new mongoose.Types.ObjectId(req.user!.id), read: false },
        { $set: { read: true } }
      );
      res.status(200).json({ success: true, data: { updated: true } });
    } catch (err: any) {
      res.status(500).json({ success: false, error: { code: 'NOTIFICATIONS_READ_ALL_ERROR', message: err.message } });
    }
  });

  return router;
}
