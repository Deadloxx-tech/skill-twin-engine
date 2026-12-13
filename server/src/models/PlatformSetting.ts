import mongoose, { Document, Schema } from 'mongoose';

export interface IPlatformSetting extends Document {
  key: 'global';
  maintenanceMode: boolean;
  allowRegistrations: boolean;
  freeAgentRunsLimit: number;
  proMonthlyPriceUsd: number;
  teamMonthlyPriceUsd: number;
  agentDefaultModel: string;
  featuredAnnouncement: string;
  updatedBy: string;
  updatedAt: Date;
}

const platformSettingSchema = new Schema<IPlatformSetting>(
  {
    key: { type: String, enum: ['global'], default: 'global', unique: true },
    maintenanceMode: { type: Boolean, default: false },
    allowRegistrations: { type: Boolean, default: true },
    freeAgentRunsLimit: { type: Number, min: 1, max: 500, default: 25 },
    proMonthlyPriceUsd: { type: Number, min: 1, max: 999, default: 14 },
    teamMonthlyPriceUsd: { type: Number, min: 1, max: 2999, default: 39 },
    agentDefaultModel: { type: String, trim: true, default: 'gemini-2.0-flash' },
    featuredAnnouncement: {
      type: String,
      trim: true,
      maxlength: 240,
      default: 'Agentic AI Studio v2.1 live — Orchestrator-Workers & Evaluator-Optimizer workflows enabled.',
    },
    updatedBy: { type: String, trim: true, default: 'system' },
  },
  { timestamps: true }
);

export const PlatformSetting = mongoose.model<IPlatformSetting>('PlatformSetting', platformSettingSchema);

export async function getGlobalSettings(): Promise<IPlatformSetting> {
  const existing = await PlatformSetting.findOne({ key: 'global' });
  if (existing) return existing;
  return PlatformSetting.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global' } },
    { upsert: true, new: true }
  );
}
