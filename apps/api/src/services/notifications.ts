import mongoose from 'mongoose';
import { Notification, NotificationType } from '../models/Notification.js';

export async function createUserNotification(params: {
  userId: string | mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string;
  metadata?: Record<string, any>;
}): Promise<void> {
  try {
    const note = new Notification({
      userId: typeof params.userId === 'string' ? new mongoose.Types.ObjectId(params.userId) : params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      ...(params.linkUrl ? { linkUrl: params.linkUrl } : {}),
      ...(params.metadata ? { metadata: params.metadata } : {}),
    });
    await note.save();
  } catch {
    // Non-blocking side effect; notification failures must never break primary workflows
  }
}
