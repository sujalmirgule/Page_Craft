import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { ResumeContentData, ResumeSectionConfig, ResumeStyleConfig } from '@pagecraft/types';

export interface IResumeVersionDocument extends Document {
  resumeId: Types.ObjectId;
  userId: Types.ObjectId;
  versionNumber: number;
  label?: string;
  templateId: string;
  style: ResumeStyleConfig;
  sectionOrder: ResumeSectionConfig[];
  content: ResumeContentData;
  createdAt: Date;
}

const ResumeVersionSchema = new Schema<IResumeVersionDocument>(
  {
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    versionNumber: { type: Number, required: true, min: 1 },
    label: { type: String, trim: true, maxlength: 80 },
    templateId: { type: String, required: true },
    style: { type: Schema.Types.Mixed, required: true },
    sectionOrder: { type: [Schema.Types.Mixed] as any, default: [] },
    content: { type: Schema.Types.Mixed, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'resume_versions',
  }
);

ResumeVersionSchema.index({ resumeId: 1, versionNumber: -1 });
ResumeVersionSchema.index({ userId: 1, createdAt: -1 });

export const ResumeVersion: Model<IResumeVersionDocument> =
  (mongoose.models.ResumeVersion as Model<IResumeVersionDocument>) ||
  mongoose.model<IResumeVersionDocument>('ResumeVersion', ResumeVersionSchema);
