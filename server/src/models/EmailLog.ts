import mongoose, { Document, Schema, Types } from 'mongoose';

export type EmailCategory = 'otp' | 'forgot_password' | 'job_alert' | 'system_update';

export interface IEmailLog extends Document {
  userId?: Types.ObjectId;
  toEmail: string;
  category: EmailCategory;
  subject: string;
  previewText: string;
  status: 'sent' | 'logged_preview' | 'failed';
  providerMessageId: string;
  errorMessage: string;
  createdAt: Date;
}

const emailLogSchema = new Schema<IEmailLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    toEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    category: {
      type: String,
      enum: ['otp', 'forgot_password', 'job_alert', 'system_update'],
      required: true,
      index: true,
    },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    previewText: { type: String, default: '', maxlength: 500 },
    status: { type: String, enum: ['sent', 'logged_preview', 'failed'], default: 'sent', index: true },
    providerMessageId: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

emailLogSchema.index({ createdAt: -1 });
emailLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

export const EmailLog = mongoose.model<IEmailLog>('EmailLog', emailLogSchema);
