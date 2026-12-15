import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import type { PlanTier } from '@pagecraft/types';

export interface IPaymentTransactionDocument extends Document {
  userId: Types.ObjectId;
  purpose: 'subscription' | 'design_purchase';
  targetPlan?: PlanTier;
  designId?: Types.ObjectId;
  amountInr: number;
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySubscriptionId?: string;
  razorpayEventId?: string;
  status: 'created' | 'captured' | 'failed' | 'refunded';
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentTransactionSchema = new Schema<IPaymentTransactionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: ['subscription', 'design_purchase'], required: true },
    targetPlan: { type: String, enum: ['free', 'pro', 'business'] },
    designId: { type: Schema.Types.ObjectId, ref: 'ReusableDesign' },
    amountInr: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    razorpayOrderId: { type: String, required: true, unique: true, trim: true },
    razorpayPaymentId: { type: String, trim: true, index: true },
    razorpaySubscriptionId: { type: String, trim: true },
    razorpayEventId: { type: String, trim: true, sparse: true, unique: true },
    status: {
      type: String,
      enum: ['created', 'captured', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'payment_transactions' }
);

PaymentTransactionSchema.index({ userId: 1, createdAt: -1 });

export const PaymentTransaction: Model<IPaymentTransactionDocument> =
  (mongoose.models.PaymentTransaction as Model<IPaymentTransactionDocument>) ||
  mongoose.model<IPaymentTransactionDocument>('PaymentTransaction', PaymentTransactionSchema);
