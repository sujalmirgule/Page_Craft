import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { PortfolioDocument } from '@pagecraft/types';

export const MAX_VISIBLE_SNAPSHOTS = 5;

export type SnapshotTrigger = 'manual' | 'autosave' | 'publish' | 'restore';

export interface IPortfolioSnapshotDocument extends Document {
  portfolioId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  createdBy: Types.ObjectId;
  label: string;
  trigger: SnapshotTrigger;
  versionNumber: number;
  fingerprint: string;
  documentSnapshot: PortfolioDocument;
  createdAt: Date;
  updatedAt: Date;
}

const PortfolioSnapshotSchema = new Schema<IPortfolioSnapshotDocument>(
  {
    portfolioId: {
      type: Schema.Types.ObjectId,
      ref: 'Portfolio',
      required: true,
      index: true,
    },
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    trigger: {
      type: String,
      enum: ['manual', 'autosave', 'publish', 'restore'],
      default: 'manual',
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    fingerprint: {
      type: String,
      required: true,
    },
    documentSnapshot: {
      type: Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: 'portfolio_snapshots',
  }
);

PortfolioSnapshotSchema.index({ portfolioId: 1, createdAt: -1 });
PortfolioSnapshotSchema.index({ portfolioId: 1, versionNumber: -1 });

export const PortfolioSnapshot: Model<IPortfolioSnapshotDocument> =
  (mongoose.models.PortfolioSnapshot as Model<IPortfolioSnapshotDocument>) ||
  mongoose.model<IPortfolioSnapshotDocument>('PortfolioSnapshot', PortfolioSnapshotSchema);
