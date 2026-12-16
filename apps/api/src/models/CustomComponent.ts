import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { FreeformElement, FreeformStyleProperties } from '@pagecraft/types';

export interface ICustomComponentDocument extends Document {
  ownerId: Types.ObjectId;
  name: string;
  description?: string;
  category: string;
  schemaVersion: number;
  favorite: boolean;
  elements: FreeformElement[];
  defaultStyles?: FreeformStyleProperties;
  previewSummary?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CustomComponentSchema = new Schema<ICustomComponentDocument>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 400, default: '' },
    category: { type: String, trim: true, maxlength: 60, default: 'General' },
    schemaVersion: { type: Number, default: 1, min: 1 },
    favorite: { type: Boolean, default: false },
    elements: { type: [Schema.Types.Mixed] as any, required: true },
    defaultStyles: { type: Schema.Types.Mixed },
    previewSummary: { type: String, trim: true, maxlength: 240 },
  },
  {
    timestamps: true,
    collection: 'reusable_components',
  }
);

CustomComponentSchema.index({ ownerId: 1, updatedAt: -1 });
CustomComponentSchema.index({ ownerId: 1, category: 1 });

export const CustomComponent: Model<ICustomComponentDocument> =
  (mongoose.models.CustomComponent as Model<ICustomComponentDocument>) ||
  mongoose.model<ICustomComponentDocument>('CustomComponent', CustomComponentSchema);
