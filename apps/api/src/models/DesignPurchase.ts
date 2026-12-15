import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IDesignPurchaseDocument extends Document {
  designId: Types.ObjectId;
  buyerId: Types.ObjectId;
  creatorId: Types.ObjectId;
  amountInr: number;
  platformShareInr: number;
  creatorShareInr: number;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  status: 'created' | 'paid' | 'failed';
  createdAt: Date;
  updatedAt: Date;
}

const DesignPurchaseSchema = new Schema<IDesignPurchaseDocument>(
  {
    designId: { type: Schema.Types.ObjectId, ref: 'ReusableDesign', required: true, index: true },
    buyerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amountInr: { type: Number, required: true, min: 0 },
    platformShareInr: { type: Number, required: true, min: 0 },
    creatorShareInr: { type: Number, required: true, min: 0 },
    razorpayOrderId: { type: String, required: true, unique: true, trim: true },
    razorpayPaymentId: { type: String, trim: true },
    status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created', index: true },
  },
  { timestamps: true, collection: 'design_purchases' }
);

DesignPurchaseSchema.index({ buyerId: 1, designId: 1, status: 1 });

export const DesignPurchase: Model<IDesignPurchaseDocument> =
  (mongoose.models.DesignPurchase as Model<IDesignPurchaseDocument>) ||
  mongoose.model<IDesignPurchaseDocument>('DesignPurchase', DesignPurchaseSchema);
