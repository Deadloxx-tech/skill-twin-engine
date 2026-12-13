import mongoose, { Document, Schema } from 'mongoose';

export type ContactCategory = 'support' | 'enterprise' | 'partnership' | 'feedback';
export type ContactStatus = 'open' | 'in_progress' | 'resolved';

export interface IContactMessage extends Document {
  ticketCode: string;
  name: string;
  email: string;
  category: ContactCategory;
  subject: string;
  message: string;
  status: ContactStatus;
  adminReply: string;
  respondedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const contactMessageSchema = new Schema<IContactMessage>(
  {
    ticketCode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 150 },
    category: {
      type: String,
      enum: ['support', 'enterprise', 'partnership', 'feedback'],
      default: 'support',
      index: true,
    },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 4000 },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved'],
      default: 'open',
      index: true,
    },
    adminReply: { type: String, trim: true, maxlength: 2000, default: '' },
    respondedBy: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

contactMessageSchema.index({ status: 1, createdAt: -1 });

export const ContactMessage = mongoose.model<IContactMessage>('ContactMessage', contactMessageSchema);
