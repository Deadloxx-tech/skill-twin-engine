import mongoose, { Document, Schema } from 'mongoose';

export type AutomationTaskType =
  | 'job-feed-sync'
  | 'skill-demand-recalibration'
  | 'interview-rubric-audit'
  | 'stale-session-cleanup'
  | 'email-job-digest';

export interface IAutomationTask extends Document {
  key: AutomationTaskType;
  name: string;
  description: string;
  scheduleLabel: string;
  enabled: boolean;
  lastRunAt: Date | null;
  lastStatus: 'idle' | 'success' | 'error';
  lastSummary: string;
  runCount: number;
  updatedAt: Date;
}

const automationTaskSchema = new Schema<IAutomationTask>(
  {
    key: {
      type: String,
      enum: ['job-feed-sync', 'skill-demand-recalibration', 'interview-rubric-audit', 'stale-session-cleanup', 'email-job-digest'],
      required: true,
      unique: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    scheduleLabel: { type: String, default: 'Every 30 mins' },
    enabled: { type: Boolean, default: true },
    lastRunAt: { type: Date, default: null },
    lastStatus: { type: String, enum: ['idle', 'success', 'error'], default: 'idle' },
    lastSummary: { type: String, default: 'Ready to execute' },
    runCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const AutomationTask = mongoose.model<IAutomationTask>('AutomationTask', automationTaskSchema);

export async function ensureDefaultAutomationTasks(): Promise<IAutomationTask[]> {
  const defaults: Array<Pick<IAutomationTask, 'key' | 'name' | 'description' | 'scheduleLabel' | 'enabled'>> = [
    {
      key: 'job-feed-sync',
      name: 'Live Job Market Feed Harvester',
      description: 'Pulls fresh remote & hybrid jobs from Remotive, Arbeitnow & The Muse, indexes skills, and emits Socket.IO updates.',
      scheduleLabel: 'Every 15 mins',
      enabled: true,
    },
    {
      key: 'skill-demand-recalibration',
      name: 'Redis Skill Demand Recalibration',
      description: 'Rebuilds Upstash Redis top-demand sorted set from active MarketJob documents so rankings stay accurate.',
      scheduleLabel: 'Hourly',
      enabled: true,
    },
    {
      key: 'interview-rubric-audit',
      name: 'Automated Interview Auto-Closer & Scorer',
      description: 'Evaluates stale active mock interviews with >= 2 candidate answers and finalizes rubric scores automatically.',
      scheduleLabel: 'Daily',
      enabled: true,
    },
    {
      key: 'stale-session-cleanup',
      name: 'Expired Refresh Token & Session Sweep',
      description: 'Purges revoked or expired auth refresh tokens to keep MongoDB collections lean at 50k+ user scale.',
      scheduleLabel: 'Daily',
      enabled: true,
    },
    {
      key: 'email-job-digest',
      name: 'Skill-Matched Job Digest Mailer',
      description: 'Matches opted-in users’ verified skills and target roles against latest MarketJob postings and sends personalized Nodemailer digests.',
      scheduleLabel: 'Daily',
      enabled: true,
    },
  ];

  for (const task of defaults) {
    await AutomationTask.updateOne({ key: task.key }, { $setOnInsert: task }, { upsert: true });
  }
  return AutomationTask.find({}).sort({ key: 1 });
}
