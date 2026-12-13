import mongoose, { Document, Schema, Types } from 'mongoose';

export type AgentPattern =
  | 'orchestrator-workers'
  | 'evaluator-optimizer'
  | 'prompt-chaining'
  | 'tool-augmented-router';

export interface IAgentTraceStep {
  stepNumber: number;
  phase: 'route' | 'worker' | 'tool' | 'evaluate' | 'synthesize';
  name: string;
  status: 'completed' | 'fallback' | 'skipped';
  summary: string;
  outputPreview: string;
  durationMs: number;
}

export interface IAgentEvaluation {
  overallScore: number;
  rubric: {
    specificity: number;
    grounding: number;
    actionability: number;
    conciseness: number;
  };
  passedThreshold: boolean;
  critique: string;
  refined: boolean;
}

export interface IAgentWorkflowRun extends Document {
  userId: Types.ObjectId;
  workflowType: string;
  pattern: AgentPattern;
  goal: string;
  intent: string;
  steps: IAgentTraceStep[];
  toolsUsed: string[];
  evaluation: IAgentEvaluation;
  finalOutput: string;
  recommendedActions: Array<{ label: string; route: string }>;
  provider: 'gemini-agentic' | 'deterministic-orchestrator';
  totalDurationMs: number;
  createdAt: Date;
}

const traceStepSchema = new Schema<IAgentTraceStep>(
  {
    stepNumber: { type: Number, required: true },
    phase: { type: String, enum: ['route', 'worker', 'tool', 'evaluate', 'synthesize'], required: true },
    name: { type: String, required: true },
    status: { type: String, enum: ['completed', 'fallback', 'skipped'], default: 'completed' },
    summary: { type: String, default: '' },
    outputPreview: { type: String, default: '' },
    durationMs: { type: Number, default: 0 },
  },
  { _id: false }
);

const agentWorkflowRunSchema = new Schema<IAgentWorkflowRun>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workflowType: { type: String, required: true, trim: true, index: true },
    pattern: {
      type: String,
      enum: ['orchestrator-workers', 'evaluator-optimizer', 'prompt-chaining', 'tool-augmented-router'],
      default: 'orchestrator-workers',
    },
    goal: { type: String, required: true, trim: true, maxlength: 2000 },
    intent: { type: String, required: true, trim: true },
    steps: { type: [traceStepSchema], default: [] },
    toolsUsed: { type: [String], default: [] },
    evaluation: {
      overallScore: { type: Number, min: 0, max: 100, default: 85 },
      rubric: {
        specificity: { type: Number, min: 0, max: 100, default: 85 },
        grounding: { type: Number, min: 0, max: 100, default: 85 },
        actionability: { type: Number, min: 0, max: 100, default: 85 },
        conciseness: { type: Number, min: 0, max: 100, default: 85 },
      },
      passedThreshold: { type: Boolean, default: true },
      critique: { type: String, default: '' },
      refined: { type: Boolean, default: false },
    },
    finalOutput: { type: String, required: true },
    recommendedActions: {
      type: [{ label: String, route: String }],
      default: [],
    },
    provider: {
      type: String,
      enum: ['gemini-agentic', 'deterministic-orchestrator'],
      default: 'deterministic-orchestrator',
    },
    totalDurationMs: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

agentWorkflowRunSchema.index({ userId: 1, createdAt: -1 });

export const AgentWorkflowRun = mongoose.model<IAgentWorkflowRun>('AgentWorkflowRun', agentWorkflowRunSchema);
