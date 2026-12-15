import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IAnalyticsEventDocument extends Document {
  portfolioId: Types.ObjectId;
  slug: string;
  pageSlug: string;
  visitorId: string;
  sessionId: string;
  source: string;
  country: string;
  device: string;
  browser: string;
  occurredAt: Date;
}

const AnalyticsEventSchema = new Schema<IAnalyticsEventDocument>(
  {
    portfolioId: { type: Schema.Types.ObjectId, ref: 'Portfolio', required: true, index: true },
    slug: { type: String, required: true, lowercase: true, trim: true, index: true },
    pageSlug: { type: String, default: '', trim: true },
    visitorId: { type: String, required: true, trim: true },
    sessionId: { type: String, required: true, trim: true },
    source: { type: String, default: 'direct', trim: true },
    country: { type: String, default: 'Unknown', trim: true },
    device: { type: String, default: 'Desktop', trim: true },
    browser: { type: String, default: 'Unknown', trim: true },
    occurredAt: { type: Date, default: () => new Date(), index: true },
  },
  { timestamps: true, collection: 'analytics_events' }
);

AnalyticsEventSchema.index({ portfolioId: 1, occurredAt: -1 });

export const AnalyticsEvent: Model<IAnalyticsEventDocument> =
  (mongoose.models.AnalyticsEvent as Model<IAnalyticsEventDocument>) ||
  mongoose.model<IAnalyticsEventDocument>('AnalyticsEvent', AnalyticsEventSchema);
