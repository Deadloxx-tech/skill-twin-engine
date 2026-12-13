import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMissingSkill {
  skill: string;
  priority: 'high' | 'medium' | 'low';
  demandCount: number;
  arenaDomain?: string;
}

export interface IRoadmapItem {
  id: string;
  skill: string;
  phase: number;
  estimatedHours: number;
  intensity: string;
  courseTitle: string;
  courseUrl: string;
  projectPrompt: string;
  arenaDomain?: string;
  completed: boolean;
}

export interface IAnalysis extends Document {
  userId: Types.ObjectId;
  targetRole: string;
  mode: 'role' | 'jd';
  jobDescriptionSnippet: string;
  matchScore: number;
  breakdown: {
    coreScore: number;
    ecosystemScore: number;
    verifiedRatio: number;
  };
  evaluatedSkills: string[];
  matchedSkills: string[];
  verifiedSkills: string[];
  framingGaps: string[];
  missingSkills: IMissingSkill[];
  roadmap: IRoadmapItem[];
  createdAt: Date;
  updatedAt: Date;
}

const missingSkillSchema = new Schema<IMissingSkill>(
  {
    skill: { type: String, required: true },
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    demandCount: { type: Number, default: 1 },
    arenaDomain: { type: String, default: '' },
  },
  { _id: false }
);

const roadmapItemSchema = new Schema<IRoadmapItem>(
  {
    id: { type: String, required: true },
    skill: { type: String, required: true },
    phase: { type: Number, required: true },
    estimatedHours: { type: Number, required: true },
    intensity: { type: String, required: true },
    courseTitle: { type: String, required: true },
    courseUrl: { type: String, required: true },
    projectPrompt: { type: String, required: true },
    arenaDomain: { type: String, default: '' },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const analysisSchema = new Schema<IAnalysis>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetRole: { type: String, required: true, trim: true, maxlength: 140 },
    mode: { type: String, enum: ['role', 'jd'], default: 'role' },
    jobDescriptionSnippet: { type: String, default: '', maxlength: 8000 },
    matchScore: { type: Number, required: true, min: 0, max: 100 },
    breakdown: {
      coreScore: { type: Number, default: 0 },
      ecosystemScore: { type: Number, default: 0 },
      verifiedRatio: { type: Number, default: 0 },
    },
    evaluatedSkills: { type: [String], default: [] },
    matchedSkills: { type: [String], default: [] },
    verifiedSkills: { type: [String], default: [] },
    framingGaps: { type: [String], default: [] },
    missingSkills: { type: [missingSkillSchema], default: [] },
    roadmap: { type: [roadmapItemSchema], default: [] },
  },
  { timestamps: true }
);

analysisSchema.index({ userId: 1, createdAt: -1 });
analysisSchema.index({ userId: 1, targetRole: 1 });

export const Analysis = mongoose.model<IAnalysis>('Analysis', analysisSchema);
