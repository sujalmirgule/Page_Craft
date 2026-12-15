import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IJobRecordDocument extends Document {
  userId: Types.ObjectId;
  workspaceId?: Types.ObjectId;
  portfolioId?: Types.ObjectId;
  queueName: 'pdf-ats-generation' | 'image-asset-optimization' | 'analytics-rollup';
  bullJobId?: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  result?: Record<string, any>;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const JobRecordSchema = new Schema<IJobRecordDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', index: true },
    portfolioId: { type: Schema.Types.ObjectId, ref: 'Portfolio', index: true },
    queueName: {
      type: String,
      enum: ['pdf-ats-generation', 'image-asset-optimization', 'analytics-rollup'],
      required: true,
    },
    bullJobId: { type: String, trim: true },
    status: {
      type: String,
      enum: ['queued', 'processing', 'completed', 'failed'],
      default: 'queued',
      index: true,
    },
    result: { type: Schema.Types.Mixed },
    errorMessage: { type: String, trim: true },
  },
  { timestamps: true, collection: 'background_jobs' }
);

JobRecordSchema.index({ userId: 1, createdAt: -1 });

export const JobRecord: Model<IJobRecordDocument> =
  (mongoose.models.JobRecord as Model<IJobRecordDocument>) ||
  mongoose.model<IJobRecordDocument>('JobRecord', JobRecordSchema);
