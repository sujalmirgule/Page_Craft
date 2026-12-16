import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { ResumeIntegrationMode, ResumeShowcaseRedaction } from '@pagecraft/types';

export interface IResumeShareDocument extends Document {
  userId: Types.ObjectId;
  resumeId: Types.ObjectId;
  publicSlug: string;
  title: string;
  allowedModes: ResumeIntegrationMode[];
  redactionSettings: ResumeShowcaseRedaction;
  versionSnapshot: Record<string, any>;
  isActive: boolean;
  consentAcceptedAt: Date;
  revokedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ResumeShareSchema = new Schema<IResumeShareDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true },
    publicSlug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'Share slug must be lowercase alphanumeric with hyphens'],
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    allowedModes: {
      type: [String],
      enum: ['download', 'online', 'embedded'],
      default: ['download', 'online', 'embedded'],
    },
    redactionSettings: {
      hideEmail: { type: Boolean, default: true },
      hidePhone: { type: Boolean, default: true },
      hideLocation: { type: Boolean, default: false },
      hideWebsite: { type: Boolean, default: false },
    },
    versionSnapshot: { type: Schema.Types.Mixed, required: true },
    isActive: { type: Boolean, default: true },
    consentAcceptedAt: { type: Date, required: true },
    revokedAt: { type: Date },
  },
  {
    timestamps: true,
    collection: 'resume_shares',
  }
);

ResumeShareSchema.index({ userId: 1, updatedAt: -1 });
ResumeShareSchema.index({ resumeId: 1 });

export const ResumeShare: Model<IResumeShareDocument> =
  (mongoose.models.ResumeShare as Model<IResumeShareDocument>) ||
  mongoose.model<IResumeShareDocument>('ResumeShare', ResumeShareSchema);
