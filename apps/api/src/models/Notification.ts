import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type NotificationType =
  | 'workspace_invite'
  | 'showcase_interaction'
  | 'domain_verified'
  | 'billing_update'
  | 'job_completed'
  | 'moderation_notice'
  | 'system';

export interface INotificationDocument extends Document {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string;
  read: boolean;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotificationDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'workspace_invite',
        'showcase_interaction',
        'domain_verified',
        'billing_update',
        'job_completed',
        'moderation_notice',
        'system',
      ],
      default: 'system',
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    linkUrl: { type: String, trim: true },
    read: { type: Boolean, default: false, index: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'notifications' }
);

NotificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export const Notification: Model<INotificationDocument> =
  (mongoose.models.Notification as Model<INotificationDocument>) ||
  mongoose.model<INotificationDocument>('Notification', NotificationSchema);
