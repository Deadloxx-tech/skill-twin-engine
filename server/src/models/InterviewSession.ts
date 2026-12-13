import mongoose, { Document, Schema, Types } from 'mongoose';

export type InterviewTrack = 'technical-screen' | 'coding' | 'system-design' | 'ai-fluency';

export interface IInterviewMessage {
  role: 'interviewer' | 'candidate';
  content: string;
  timestamp: Date;
}

export interface IInterviewSession extends Document {
  userId: Types.ObjectId;
  track: InterviewTrack;
  targetRole: string;
  durationMinutes: number;
  status: 'active' | 'completed';
  messages: IInterviewMessage[];
  overallScore: number | null;
  rubric: {
    clarity: number;
    technicalDepth: number;
    problemSolving: number;
  };
  feedbackSummary: string;
  createdAt: Date;
  updatedAt: Date;
}

const interviewSessionSchema = new Schema<IInterviewSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    track: {
      type: String,
      enum: ['technical-screen', 'coding', 'system-design', 'ai-fluency'],
      required: true,
    },
    targetRole: { type: String, default: 'Software Engineer', maxlength: 120 },
    durationMinutes: { type: Number, default: 30 },
    status: { type: String, enum: ['active', 'completed'], default: 'active' },
    messages: {
      type: [
        {
          role: { type: String, enum: ['interviewer', 'candidate'], required: true },
          content: { type: String, required: true },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    overallScore: { type: Number, default: null },
    rubric: {
      clarity: { type: Number, default: 0 },
      technicalDepth: { type: Number, default: 0 },
      problemSolving: { type: Number, default: 0 },
    },
    feedbackSummary: { type: String, default: '' },
  },
  { timestamps: true }
);

interviewSessionSchema.index({ userId: 1, createdAt: -1 });

export const InterviewSession = mongoose.model<IInterviewSession>('InterviewSession', interviewSessionSchema);
