import mongoose, { Document, Schema } from 'mongoose';

export type OtpPurpose = 'verify_email' | 'forgot_password' | 'login_otp';

export interface IOtpCode extends Document {
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

const otpCodeSchema = new Schema<IOtpCode>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: {
      type: String,
      enum: ['verify_email', 'forgot_password', 'login_otp'],
      required: true,
      index: true,
    },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

otpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpCodeSchema.index({ email: 1, purpose: 1, createdAt: -1 });

export const OtpCode = mongoose.model<IOtpCode>('OtpCode', otpCodeSchema);
