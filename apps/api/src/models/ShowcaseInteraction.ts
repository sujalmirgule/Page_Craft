import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IShowcaseLikeDocument extends Document {
  entryId: Types.ObjectId;
  userId: Types.ObjectId;
  createdAt: Date;
}

const ShowcaseLikeSchema = new Schema<IShowcaseLikeDocument>(
  {
    entryId: { type: Schema.Types.ObjectId, ref: 'ShowcaseEntry', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true, collection: 'showcase_likes' }
);

ShowcaseLikeSchema.index({ entryId: 1, userId: 1 }, { unique: true });

export interface IShowcaseRatingDocument extends Document {
  entryId: Types.ObjectId;
  userId: Types.ObjectId;
  rating: number;
  createdAt: Date;
  updatedAt: Date;
}

const ShowcaseRatingSchema = new Schema<IShowcaseRatingDocument>(
  {
    entryId: { type: Schema.Types.ObjectId, ref: 'ShowcaseEntry', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
  },
  { timestamps: true, collection: 'showcase_ratings' }
);

ShowcaseRatingSchema.index({ entryId: 1, userId: 1 }, { unique: true });

export interface IShowcaseCommentDocument extends Document {
  entryId: Types.ObjectId;
  authorId: Types.ObjectId;
  authorName: string;
  body: string;
  moderationStatus: 'approved' | 'flagged' | 'removed';
  createdAt: Date;
  updatedAt: Date;
}

const ShowcaseCommentSchema = new Schema<IShowcaseCommentDocument>(
  {
    entryId: { type: Schema.Types.ObjectId, ref: 'ShowcaseEntry', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authorName: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
    moderationStatus: {
      type: String,
      enum: ['approved', 'flagged', 'removed'],
      default: 'approved',
      index: true,
    },
  },
  { timestamps: true, collection: 'showcase_comments' }
);

ShowcaseCommentSchema.index({ entryId: 1, createdAt: -1 });

export const ShowcaseLike: Model<IShowcaseLikeDocument> =
  (mongoose.models.ShowcaseLike as Model<IShowcaseLikeDocument>) ||
  mongoose.model<IShowcaseLikeDocument>('ShowcaseLike', ShowcaseLikeSchema);

export const ShowcaseRating: Model<IShowcaseRatingDocument> =
  (mongoose.models.ShowcaseRating as Model<IShowcaseRatingDocument>) ||
  mongoose.model<IShowcaseRatingDocument>('ShowcaseRating', ShowcaseRatingSchema);

export const ShowcaseComment: Model<IShowcaseCommentDocument> =
  (mongoose.models.ShowcaseComment as Model<IShowcaseCommentDocument>) ||
  mongoose.model<IShowcaseCommentDocument>('ShowcaseComment', ShowcaseCommentSchema);
