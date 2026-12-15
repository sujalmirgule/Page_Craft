import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type DomainSslStatus = 'pending' | 'dns_verified' | 'provisioning_ssl' | 'active' | 'failed';

export interface IDomainRecordDocument extends Document {
  portfolioId: Types.ObjectId;
  workspaceId: Types.ObjectId;
  ownerId: Types.ObjectId;
  domain: string;
  verificationToken: string;
  expectedCnameTarget: string;
  verified: boolean;
  sslActive: boolean;
  sslStatus: DomainSslStatus;
  lastCheckedAt?: Date;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const DomainRecordSchema = new Schema<IDomainRecordDocument>(
  {
    portfolioId: { type: Schema.Types.ObjectId, ref: 'Portfolio', required: true, index: true },
    workspaceId: { type: Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    domain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    verificationToken: { type: String, required: true, trim: true },
    expectedCnameTarget: { type: String, required: true, trim: true },
    verified: { type: Boolean, default: false, index: true },
    sslActive: { type: Boolean, default: false },
    sslStatus: {
      type: String,
      enum: ['pending', 'dns_verified', 'provisioning_ssl', 'active', 'failed'],
      default: 'pending',
    },
    lastCheckedAt: { type: Date },
    lastError: { type: String, trim: true },
  },
  { timestamps: true, collection: 'domains' }
);

DomainRecordSchema.index({ portfolioId: 1, createdAt: -1 });

export const DomainRecord: Model<IDomainRecordDocument> =
  (mongoose.models.DomainRecord as Model<IDomainRecordDocument>) ||
  mongoose.model<IDomainRecordDocument>('DomainRecord', DomainRecordSchema);
