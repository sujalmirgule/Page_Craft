import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { PortfolioDocument } from '@pagecraft/types';

export interface IPublishedSiteDocument extends Document {
  portfolioId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  ownerId: Types.ObjectId;
  slug: string;
  customDomain?: string;
  publishVersion: number;
  publishedBy: Types.ObjectId;
  publishedAt: Date;
  snapshot: PortfolioDocument;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PublishedSiteSchema = new Schema<IPublishedSiteDocument>(
  {
    portfolioId: {
      type: Schema.Types.ObjectId,
      ref: 'Portfolio',
      required: true,
      unique: true,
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
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    customDomain: {
      type: String,
      lowercase: true,
      trim: true,
      sparse: true,
      unique: true,
    },
    publishVersion: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    publishedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    publishedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    snapshot: {
      type: Schema.Types.Mixed,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    collection: 'published_sites',
  }
);

PublishedSiteSchema.index({ slug: 1, isActive: 1 });
PublishedSiteSchema.index({ customDomain: 1, isActive: 1 }, { sparse: true });

export const PublishedSite: Model<IPublishedSiteDocument> =
  (mongoose.models.PublishedSite as Model<IPublishedSiteDocument>) ||
  mongoose.model<IPublishedSiteDocument>('PublishedSite', PublishedSiteSchema);
