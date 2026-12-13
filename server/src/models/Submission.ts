import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ISubmission extends Document {
  userId: Types.ObjectId;
  challengeSlug: string;
  domain: string;
  language: string;
  code: string;
  mode: 'run' | 'submit';
  status: 'passed' | 'failed' | 'error';
  score: number;
  executionTimeMs: number;
  outputSummary: string;
  testResults: Array<{
    name: string;
    passed: boolean;
    actual?: string;
    expected?: string;
    error?: string;
  }>;
  createdAt: Date;
}

const submissionSchema = new Schema<ISubmission>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    challengeSlug: { type: String, required: true, index: true },
    domain: { type: String, required: true, index: true },
    language: { type: String, required: true },
    code: { type: String, required: true, maxlength: 50000 },
    mode: { type: String, enum: ['run', 'submit'], default: 'run' },
    status: { type: String, enum: ['passed', 'failed', 'error'], required: true },
    score: { type: Number, default: 0 },
    executionTimeMs: { type: Number, default: 0 },
    outputSummary: { type: String, default: '' },
    testResults: {
      type: [
        {
          name: String,
          passed: Boolean,
          actual: String,
          expected: String,
          error: String,
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

submissionSchema.index({ userId: 1, challengeSlug: 1, createdAt: -1 });
submissionSchema.index({ userId: 1, domain: 1, status: 1 });

export const Submission = mongoose.model<ISubmission>('Submission', submissionSchema);
