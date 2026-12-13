import mongoose, { Document, Schema } from 'mongoose';
import { InterviewTrack } from './InterviewSession.js';

export interface IInterviewCampaign extends Document {
  title: string;
  track: InterviewTrack;
  targetRole: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  durationMinutes: number;
  openingPrompt: string;
  evaluationCriteria: string[];
  isAutomated: boolean;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const interviewCampaignSchema = new Schema<IInterviewCampaign>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    track: {
      type: String,
      enum: ['technical-screen', 'coding', 'system-design', 'ai-fluency'],
      required: true,
      index: true,
    },
    targetRole: { type: String, required: true, trim: true, maxlength: 120 },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    durationMinutes: { type: Number, min: 10, max: 120, default: 30 },
    openingPrompt: { type: String, required: true, trim: true, maxlength: 2000 },
    evaluationCriteria: { type: [String], default: [] },
    isAutomated: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: String, default: 'admin' },
  },
  { timestamps: true }
);

export const InterviewCampaign = mongoose.model<IInterviewCampaign>('InterviewCampaign', interviewCampaignSchema);
