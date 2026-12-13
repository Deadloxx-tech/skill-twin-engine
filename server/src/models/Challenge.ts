import mongoose, { Document, Schema } from 'mongoose';

export type ChallengeDomain =
  | 'sql'
  | 'python'
  | 'javascript'
  | 'java'
  | 'cpp'
  | 'algorithms'
  | 'data-structures'
  | 'react'
  | 'system-design'
  | 'ai';

export interface ITestCase {
  name: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface IChallenge extends Document {
  slug: string;
  title: string;
  domain: ChallengeDomain;
  subdomain: string;
  skillTier: 'Basic' | 'Intermediate' | 'Advanced';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  maxScore: number;
  successRate: number;
  shortDescription: string;
  promptMarkdown: string;
  constraints: string[];
  supportedLanguages: string[];
  starterCode: Record<string, string>;
  sqlSetup?: {
    schemaSql: string;
    seedSql: string;
    expectedRowsJson: string;
    tableDescriptions: Array<{ table: string; columns: string[] }>;
  };
  testCases: ITestCase[];
  hints: string[];
  order: number;
}

const challengeSchema = new Schema<IChallenge>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true },
    title: { type: String, required: true, trim: true },
    domain: {
      type: String,
      required: true,
      enum: ['sql', 'python', 'javascript', 'java', 'cpp', 'algorithms', 'data-structures', 'react', 'system-design', 'ai'],
      index: true,
    },
    subdomain: { type: String, required: true, index: true },
    skillTier: { type: String, enum: ['Basic', 'Intermediate', 'Advanced'], default: 'Basic', index: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Easy', index: true },
    maxScore: { type: Number, default: 20 },
    successRate: { type: Number, default: 88.5 },
    shortDescription: { type: String, required: true },
    promptMarkdown: { type: String, required: true },
    constraints: { type: [String], default: [] },
    supportedLanguages: { type: [String], default: ['javascript', 'python'] },
    starterCode: { type: Schema.Types.Mixed, default: {} },
    sqlSetup: {
      type: new Schema(
        {
          schemaSql: { type: String, required: true },
          seedSql: { type: String, required: true },
          expectedRowsJson: { type: String, required: true },
          tableDescriptions: {
            type: [{ table: String, columns: [String] }],
            default: [],
          },
        },
        { _id: false }
      ),
      required: false,
    },
    testCases: {
      type: [
        {
          name: String,
          input: String,
          expectedOutput: String,
          isHidden: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    hints: { type: [String], default: [] },
    order: { type: Number, default: 1 },
  },
  { timestamps: true }
);

challengeSchema.index({ domain: 1, difficulty: 1, skillTier: 1, subdomain: 1 });

export const Challenge = mongoose.model<IChallenge>('Challenge', challengeSchema);
