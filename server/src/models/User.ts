import mongoose, { Document, Schema } from 'mongoose';

export type UserRole = 'user' | 'mentor' | 'admin';
export type SubscriptionPlan = 'free' | 'pro' | 'team';
export type PlanStatus = 'active' | 'past_due' | 'canceled';

export interface IUserProfile {
  fullName: string;
  headline: string;
  targetRole: string;
  weeklyHours: number;
  cgpa: number;
  githubUsername: string;
  linkedinUrl: string;
  manualSkills: string[];
  arenaPoints: number;
  arenaSolvedSlugs: string[];
}

export interface IEmailPreferences {
  jobAlerts: boolean;
  systemUpdates: boolean;
  digestFrequency: 'instant' | 'daily' | 'weekly';
}

export interface IUser extends Document {
  email: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  plan: SubscriptionPlan;
  planStatus: PlanStatus;
  planExpiresAt: Date | null;
  agentRunsUsed: number;
  emailVerified: boolean;
  emailPreferences: IEmailPreferences;
  isActive: boolean;
  failedLoginAttempts: number;
  lockUntil: Date | null;
  lastLoginAt: Date | null;
  profile: IUserProfile;
  createdAt: Date;
  updatedAt: Date;
}

const userProfileSchema = new Schema<IUserProfile>(
  {
    fullName: { type: String, trim: true, maxlength: 100, default: '' },
    headline: { type: String, trim: true, maxlength: 160, default: '' },
    targetRole: { type: String, trim: true, maxlength: 120, default: 'Software Engineer' },
    weeklyHours: { type: Number, min: 1, max: 80, default: 10 },
    cgpa: { type: Number, min: 0, max: 10, default: 0 },
    githubUsername: { type: String, trim: true, lowercase: true, maxlength: 60, default: '' },
    linkedinUrl: { type: String, trim: true, maxlength: 250, default: '' },
    manualSkills: { type: [String], default: [] },
    arenaPoints: { type: Number, min: 0, default: 0 },
    arenaSolvedSlugs: { type: [String], default: [] },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 150,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 40,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'mentor', 'admin'], default: 'user', index: true },
    plan: { type: String, enum: ['free', 'pro', 'team'], default: 'free', index: true },
    planStatus: { type: String, enum: ['active', 'past_due', 'canceled'], default: 'active' },
    planExpiresAt: { type: Date, default: null },
    agentRunsUsed: { type: Number, min: 0, default: 0 },
    emailVerified: { type: Boolean, default: false },
    emailPreferences: {
      jobAlerts: { type: Boolean, default: true },
      systemUpdates: { type: Boolean, default: true },
      digestFrequency: { type: String, enum: ['instant', 'daily', 'weekly'], default: 'daily' },
    },
    isActive: { type: Boolean, default: true },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    lastLoginAt: { type: Date, default: null },
    profile: { type: userProfileSchema, default: () => ({}) },
  },
  { timestamps: true }
);

userSchema.index({ 'profile.githubUsername': 1 }, { sparse: true });
userSchema.index({ 'profile.arenaPoints': -1 });

export const User = mongoose.model<IUser>('User', userSchema);
