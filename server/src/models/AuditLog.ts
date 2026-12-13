import mongoose, { Document, Schema, Types } from 'mongoose';

export type AuditAction =
  | 'REGISTER'
  | 'LOGIN'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'TOKEN_REUSE_DETECTED'
  | 'RESUME_UPLOAD'
  | 'ANALYSIS_CREATED'
  | 'ANALYSIS_DELETED'
  | 'UNAUTHORIZED_ACCESS'
  | 'PROFILE_UPDATED'
  | 'ADMIN_ACTION'
  | 'PLAN_CHECKOUT'
  | 'AGENT_WORKFLOW_RUN'
  | 'EMAIL_VERIFIED'
  | 'PASSWORD_RESET'
  | 'EMAIL_BROADCAST';

export interface IAuditLog extends Document {
  userId?: Types.ObjectId;
  action: AuditAction;
  ip: string;
  userAgent: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    action: { type: String, required: true, index: true },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    metadata: { type: Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
