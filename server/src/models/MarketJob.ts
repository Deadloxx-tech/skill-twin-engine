import mongoose, { Document, Schema } from 'mongoose';

export interface IMarketJob extends Document {
  externalId: string;
  title: string;
  roleSlug: string;
  company: string;
  location: string;
  remote: boolean;
  platform: string;
  url: string;
  salaryRange: string;
  descriptionSnippet: string;
  requiredSkills: string[];
  postedAt: Date;
  expiresAt: Date;
}

const marketJobSchema = new Schema<IMarketJob>(
  {
    externalId: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    roleSlug: { type: String, required: true, index: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, default: 'Remote' },
    remote: { type: Boolean, default: true },
    platform: { type: String, required: true, index: true },
    url: { type: String, required: true },
    salaryRange: { type: String, default: '' },
    descriptionSnippet: { type: String, default: '' },
    requiredSkills: { type: [String], default: [], index: true },
    postedAt: { type: Date, default: Date.now, index: true },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) },
  },
  { timestamps: true }
);

marketJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
marketJobSchema.index({ title: 'text', requiredSkills: 'text', company: 'text' });

export const MarketJob = mongoose.model<IMarketJob>('MarketJob', marketJobSchema);
