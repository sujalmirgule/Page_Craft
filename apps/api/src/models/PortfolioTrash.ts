import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { PortfolioDocument } from '@pagecraft/types';

export const TRASH_RETENTION_DAYS = 7;

export interface IPortfolioTrashDocument extends Document {
  originalPortfolioId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  ownerId: Types.ObjectId;
  deletedBy: Types.ObjectId;
  originalSlug: string;
  title: string;
  snapshot: PortfolioDocument;
  deletedAt: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PortfolioTrashSchema = new Schema<IPortfolioTrashDocument>(
  {
    originalPortfolioId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    originalSlug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    snapshot: {
      type: Schema.Types.Mixed,
      required: true,
    },
    deletedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000),
    },
  },
  {
    timestamps: true,
    collection: 'portfolio_trash',
  }
);

PortfolioTrashSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
PortfolioTrashSchema.index({ workspaceId: 1, deletedAt: -1 });

export const PortfolioTrash: Model<IPortfolioTrashDocument> =
  (mongoose.models.PortfolioTrash as Model<IPortfolioTrashDocument>) ||
  mongoose.model<IPortfolioTrashDocument>('PortfolioTrash', PortfolioTrashSchema);
