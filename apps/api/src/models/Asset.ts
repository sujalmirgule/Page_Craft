import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IAssetDocument extends Document {
  workspaceId: Types.ObjectId;
  portfolioId?: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  publicId: string;
  secureUrl: string;
  resourceType: 'image' | 'raw' | 'video';
  format: string;
  bytes: number;
  width?: number;
  height?: number;
  originalFilename: string;
  folder: string;
  optimized: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AssetSchema = new Schema<IAssetDocument>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
      index: true,
    },
    portfolioId: {
      type: Schema.Types.ObjectId,
      ref: 'Portfolio',
      index: true,
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    publicId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    secureUrl: {
      type: String,
      required: true,
      trim: true,
    },
    resourceType: {
      type: String,
      enum: ['image', 'raw', 'video'],
      default: 'image',
    },
    format: {
      type: String,
      default: 'webp',
    },
    bytes: {
      type: Number,
      default: 0,
      min: 0,
    },
    width: { type: Number },
    height: { type: Number },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
    },
    folder: {
      type: String,
      default: 'pagecraft',
    },
    optimized: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    collection: 'media_assets',
  }
);

AssetSchema.index({ workspaceId: 1, createdAt: -1 });
AssetSchema.index({ portfolioId: 1, createdAt: -1 });

export const Asset: Model<IAssetDocument> =
  (mongoose.models.Asset as Model<IAssetDocument>) ||
  mongoose.model<IAssetDocument>('Asset', AssetSchema);
