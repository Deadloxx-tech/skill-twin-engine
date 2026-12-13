import mongoose, { Document, Schema } from 'mongoose';

export interface IRoleBenchmark extends Document {
  title: string;
  slug: string;
  category: string;
  normalizedSkills: string[];
  rawSkills: string[];
  source: 'csv' | 'syllabus' | 'custom';
}

const roleBenchmarkSchema = new Schema<IRoleBenchmark>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: { type: String, default: 'Engineering', index: true },
    normalizedSkills: { type: [String], default: [] },
    rawSkills: { type: [String], default: [] },
    source: { type: String, enum: ['csv', 'syllabus', 'custom'], default: 'csv' },
  },
  { timestamps: true }
);

roleBenchmarkSchema.index({ title: 'text', normalizedSkills: 'text' });

export const RoleBenchmark = mongoose.model<IRoleBenchmark>('RoleBenchmark', roleBenchmarkSchema);
