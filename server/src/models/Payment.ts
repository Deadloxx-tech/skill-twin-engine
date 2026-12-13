import mongoose, { Document, Schema, Types } from 'mongoose';

export type PaymentPlan = 'pro' | 'team';
export type BillingCycle = 'monthly' | 'annual';
export type PaymentStatus = 'paid' | 'pending' | 'refunded' | 'failed';
export type PaymentProvider = 'stripe-sim' | 'razorpay-sim' | 'manual-admin';

export interface IPayment extends Document {
  userId: Types.ObjectId;
  userEmail: string;
  userName: string;
  plan: PaymentPlan;
  billingCycle: BillingCycle;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  provider: PaymentProvider;
  transactionId: string;
  invoiceNumber: string;
  notes: string;
  refundedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    userName: { type: String, trim: true, default: '' },
    plan: { type: String, enum: ['pro', 'team'], required: true, index: true },
    billingCycle: { type: String, enum: ['monthly', 'annual'], default: 'monthly' },
    amountCents: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD', uppercase: true, maxlength: 6 },
    status: {
      type: String,
      enum: ['paid', 'pending', 'refunded', 'failed'],
      default: 'paid',
      index: true,
    },
    provider: {
      type: String,
      enum: ['stripe-sim', 'razorpay-sim', 'manual-admin'],
      default: 'stripe-sim',
    },
    transactionId: { type: String, required: true, unique: true, trim: true },
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    notes: { type: String, trim: true, maxlength: 400, default: '' },
    refundedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
