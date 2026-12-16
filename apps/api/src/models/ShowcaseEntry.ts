import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { ShowcaseCategory } from '@pagecraft/types';

export interface IShowcaseEntryDocument extends Document {
  portfolioId: Types.ObjectId;
  publishedSiteId?: Types.ObjectId;
  authorId: Types.ObjectId;
  authorName: string;
  slug: string;
  title: string;
  summary: string;
  category: ShowcaseCategory;
  tags: string[];
  thumbnailUrl?: string;
  likesCount: number;
  commentsCount: number;
  ratingsCount: number;
  ratingSum: number;
  averageRating: number;
  isFeatured: boolean;
  isCuratedExample?: boolean;
  moderationStatus: 'approved' | 'pending' | 'flagged' | 'removed';
  moderationNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ShowcaseEntrySchema = new Schema<IShowcaseEntryDocument>(
  {
    portfolioId: { type: Schema.Types.ObjectId, ref: 'Portfolio', required: true, unique: true, index: true },
    publishedSiteId: { type: Schema.Types.ObjectId, ref: 'PublishedSite' },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authorName: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    summary: { type: String, required: true, trim: true, maxlength: 500 },
    category: {
      type: String,
      enum: ['software-engineer', 'designer', 'product-manager', 'student', 'other'],
      required: true,
      index: true,
    },
    tags: { type: [String], default: [], index: true },
    thumbnailUrl: { type: String, trim: true, default: '' },
    likesCount: { type: Number, default: 0, min: 0 },
    commentsCount: { type: Number, default: 0, min: 0 },
    ratingsCount: { type: Number, default: 0, min: 0 },
    ratingSum: { type: Number, default: 0, min: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    isFeatured: { type: Boolean, default: false, index: true },
    isCuratedExample: { type: Boolean, default: false, index: true },
    moderationStatus: {
      type: String,
      enum: ['approved', 'pending', 'flagged', 'removed'],
      default: 'approved',
      index: true,
    },
    moderationNote: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true, collection: 'showcase_entries' }
);

ShowcaseEntrySchema.index({ moderationStatus: 1, likesCount: -1 });
ShowcaseEntrySchema.index({ moderationStatus: 1, averageRating: -1 });

export const ShowcaseEntry: Model<IShowcaseEntryDocument> =
  (mongoose.models.ShowcaseEntry as Model<IShowcaseEntryDocument>) ||
  mongoose.model<IShowcaseEntryDocument>('ShowcaseEntry', ShowcaseEntrySchema);
