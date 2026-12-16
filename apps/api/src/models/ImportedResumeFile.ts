import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { ResumeImportExtraction } from '@pagecraft/types';

export interface IImportedResumeFileDocument extends Document {
  userId: Types.ObjectId;
  fileName: string;
  mimeType: string;
  fileType: 'pdf' | 'docx';
  byteSize: number;
  sha256Hash: string;
  extractionMethod: 'digital_pdf' | 'scanned_ocr' | 'docx';
  pageCount: number;
  warnings: string[];
  extractedTextPreview: string;
  confidenceBySection: Record<string, 'high' | 'medium' | 'low' | 'empty'>;
  extractedData: ResumeImportExtraction['extractedData'];
  status: 'pending_review' | 'applied' | 'discarded';
  appliedAt?: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ImportedResumeFileSchema = new Schema<IImportedResumeFileDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    fileName: { type: String, required: true, trim: true, maxlength: 200 },
    mimeType: { type: String, required: true, trim: true },
    fileType: { type: String, enum: ['pdf', 'docx'], required: true },
    byteSize: { type: Number, required: true, min: 1 },
    sha256Hash: { type: String, required: true },
    extractionMethod: {
      type: String,
      enum: ['digital_pdf', 'scanned_ocr', 'docx'],
      required: true,
    },
    pageCount: { type: Number, default: 1, min: 1 },
    warnings: { type: [String], default: [] },
    extractedTextPreview: { type: String, default: '', maxlength: 8000 },
    confidenceBySection: { type: Schema.Types.Mixed, default: () => ({}) },
    extractedData: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['pending_review', 'applied', 'discarded'],
      default: 'pending_review',
    },
    appliedAt: { type: Date },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  },
  {
    timestamps: true,
    collection: 'imported_resume_files',
  }
);

ImportedResumeFileSchema.index({ userId: 1, createdAt: -1 });
ImportedResumeFileSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ImportedResumeFile: Model<IImportedResumeFileDocument> =
  (mongoose.models.ImportedResumeFile as Model<IImportedResumeFileDocument>) ||
  mongoose.model<IImportedResumeFileDocument>('ImportedResumeFile', ImportedResumeFileSchema);
