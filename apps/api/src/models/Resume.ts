import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type {
  ResumeContentData,
  ResumeSectionConfig,
  ResumeStyleConfig,
  ResumeSyncMetadata,
} from '@pagecraft/types';

export interface IResumeDocument extends Document {
  userId: Types.ObjectId;
  title: string;
  targetRole?: string;
  templateId: string;
  style: ResumeStyleConfig;
  sectionOrder: ResumeSectionConfig[];
  content: ResumeContentData;
  isPrivate: boolean;
  syncStatus: ResumeSyncMetadata;
  createdAt: Date;
  updatedAt: Date;
}

const ResumeSchema = new Schema<IResumeDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    targetRole: { type: String, trim: true, maxlength: 120, default: '' },
    templateId: { type: String, required: true, default: 'modern-olive-editorial' },
    style: { type: Schema.Types.Mixed, required: true },
    sectionOrder: { type: [Schema.Types.Mixed] as any, default: [] },
    content: { type: Schema.Types.Mixed, required: true },
    isPrivate: { type: Boolean, default: true },
    syncStatus: {
      type: Schema.Types.Mixed,
      default: () => ({
        linkedToProfile: true,
        customizedFields: [],
        pendingConflicts: [],
      }),
    },
  },
  {
    timestamps: true,
    collection: 'resumes',
  }
);

ResumeSchema.index({ userId: 1, updatedAt: -1 });

export const Resume: Model<IResumeDocument> =
  (mongoose.models.Resume as Model<IResumeDocument>) ||
  mongoose.model<IResumeDocument>('Resume', ResumeSchema);
