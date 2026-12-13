import { Request } from 'express';
import { Types } from 'mongoose';
import { AuditAction, AuditLog } from '../models/AuditLog.js';

export function recordAudit(
  req: Request,
  action: AuditAction,
  userId?: string | Types.ObjectId,
  metadata: Record<string, unknown> = {}
): void {
  AuditLog.create({
    userId: userId ? new Types.ObjectId(userId.toString()) : undefined,
    action,
    ip: req.ip || req.socket.remoteAddress || '',
    userAgent: (req.headers['user-agent'] || '').slice(0, 250),
    metadata,
  }).catch((err) => {
    console.warn('AuditLog write skipped:', (err as Error).message);
  });
}
