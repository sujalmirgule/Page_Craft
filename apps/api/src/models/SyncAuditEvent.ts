import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { SyncDirection } from '@pagecraft/types';

export interface ISyncAuditEventDocument extends Document {
  userId: Types.ObjectId;
  direction: SyncDirection;
  targetType: 'profile' | 'resume' | 'portfolio';
  targetId: string;
  appliedFields: string[];
  conflictResolutions: Record<string, 'keep_target' | 'overwrite_with_source'>;
  beforeSnapshot: Record<string, any>;
  afterSnapshot: Record<string, any>;
  rolledBackAt?: Date;
  createdAt: Date;
}

const SyncAuditEventSchema = new Schema<ISyncAuditEventDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    direction: {
      type: String,
      enum: [
        'profile_to_resume',
        'profile_to_portfolio',
        'resume_to_profile',
        'portfolio_to_profile',
      ],
      required: true,
    },
    targetType: { type: String, enum: ['profile', 'resume', 'portfolio'], required: true },
    targetId: { type: String, required: true },
    appliedFields: { type: [String], default: [] },
    conflictResolutions: { type: Schema.Types.Mixed, default: () => ({}) },
    beforeSnapshot: { type: Schema.Types.Mixed, required: true },
    afterSnapshot: { type: Schema.Types.Mixed, required: true },
    rolledBackAt: { type: Date },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'sync_audit_events',
  }
);

SyncAuditEventSchema.index({ userId: 1, createdAt: -1 });
SyncAuditEventSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export const SyncAuditEvent: Model<ISyncAuditEventDocument> =
  (mongoose.models.SyncAuditEvent as Model<ISyncAuditEventDocument>) ||
  mongoose.model<ISyncAuditEventDocument>('SyncAuditEvent', SyncAuditEventSchema);
