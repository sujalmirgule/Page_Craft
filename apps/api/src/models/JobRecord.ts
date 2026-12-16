import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IJobRecordDocument extends Document {
  userId: Types.ObjectId;
  workspaceId?: Types.ObjectId;
  portfolioId?: Types.ObjectId;
  resumeId?: Types.ObjectId;
  queueName:
    | 'pdf-ats-generation'
    | 'resume-pdf-export'
    | 'resume-import-ocr'
    | 'image-asset-optimization'
    | 'analytics-rollup';
  bullJobId?: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  attempts?: number;
  maxAttempts?: number;
  result?: Record<string, any>;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const JobRecordSchema = new Schema<IJobRecordDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace' },
    portfolioId: { type: Schema.Types.ObjectId, ref: 'Portfolio' },
    resumeId: { type: Schema.Types.ObjectId, ref: 'Resume' },
    queueName: {
      type: String,
      enum: [
        'pdf-ats-generation',
        'resume-pdf-export',
        'resume-import-ocr',
        'image-asset-optimization',
        'analytics-rollup',
      ],
      required: true,
    },
    bullJobId: { type: String, trim: true },
    status: {
      type: String,
      enum: ['queued', 'processing', 'completed', 'failed'],
      default: 'queued',
    },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 3, min: 1 },
    result: { type: Schema.Types.Mixed },
    errorMessage: { type: String, trim: true },
  },
  { timestamps: true, collection: 'background_jobs' }
);

JobRecordSchema.index({ userId: 1, createdAt: -1 });
JobRecordSchema.index({ status: 1, updatedAt: -1 });

export const JobRecord: Model<IJobRecordDocument> =
  (mongoose.models.JobRecord as Model<IJobRecordDocument>) ||
  mongoose.model<IJobRecordDocument>('JobRecord', JobRecordSchema);
