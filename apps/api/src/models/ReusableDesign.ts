import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { PortfolioDocument, ShowcaseCategory } from '@pagecraft/types';

export type DesignVisibility = 'free' | 'paid' | 'private';
export type ModerationStatus = 'approved' | 'pending' | 'flagged' | 'removed';

export interface IReusableDesignDocument extends Document {
  templateKey?: string;
  isOfficialTemplate?: boolean;
  version?: number;
  audience?: string;
  styleTags?: string[];
  title: string;
  slug: string;
  description: string;
  category: ShowcaseCategory;
  tags: string[];
  thumbnailUrl?: string;
  authorId: Types.ObjectId;
  authorName: string;
  workspaceId?: Types.ObjectId;
  visibility: DesignVisibility;
  priceInr: number;
  platformFeePercent: number;
  creatorSharePercent: number;
  designSnapshot: Pick<PortfolioDocument, 'theme' | 'navigation' | 'pages'>;
  useCount: number;
  moderationStatus: ModerationStatus;
  moderationNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ReusableDesignSchema = new Schema<IReusableDesignDocument>(
  {
    templateKey: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      unique: true,
    },
    isOfficialTemplate: { type: Boolean, default: false, index: true },
    version: { type: Number, default: 1, min: 1 },
    audience: { type: String, trim: true, maxlength: 200, default: '' },
    styleTags: { type: [String], default: [], index: true },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'Slug must contain lowercase alphanumeric characters and hyphens'],
      index: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    category: {
      type: String,
      enum: ['software-engineer', 'designer', 'product-manager', 'student', 'other'],
      required: true,
      index: true,
    },
    tags: { type: [String], default: [], index: true },
    thumbnailUrl: { type: String, trim: true, default: '' },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authorName: { type: String, required: true, trim: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', index: true },
    visibility: {
      type: String,
      enum: ['free', 'paid', 'private'],
      default: 'free',
      index: true,
    },
    priceInr: { type: Number, default: 0, min: 0 },
    platformFeePercent: { type: Number, default: 30 },
    creatorSharePercent: { type: Number, default: 70 },
    designSnapshot: { type: Schema.Types.Mixed, required: true },
    useCount: { type: Number, default: 0, min: 0 },
    moderationStatus: {
      type: String,
      enum: ['approved', 'pending', 'flagged', 'removed'],
      default: 'approved',
      index: true,
    },
    moderationNote: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true, collection: 'reusable_designs' }
);

ReusableDesignSchema.index({ visibility: 1, moderationStatus: 1, createdAt: -1 });

export const ReusableDesign: Model<IReusableDesignDocument> =
  (mongoose.models.ReusableDesign as Model<IReusableDesignDocument>) ||
  mongoose.model<IReusableDesignDocument>('ReusableDesign', ReusableDesignSchema);
