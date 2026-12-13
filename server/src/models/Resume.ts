import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IResume extends Document {
  userId: Types.ObjectId;
  originalName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  contentHash: string;
  extractedText: string;
  extractedSkills: string[];
  createdAt: Date;
}

const resumeSchema = new Schema<IResume>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    originalName: { type: String, required: true, maxlength: 200 },
    storageKey: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    contentHash: { type: String, required: true },
    extractedText: { type: String, required: true },
    extractedSkills: { type: [String], default: [] },
  },
  { timestamps: true }
);

resumeSchema.index({ userId: 1, createdAt: -1 });

export const Resume = mongoose.model<IResume>('Resume', resumeSchema);
