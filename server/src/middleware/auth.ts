import { NextFunction, Request, Response } from 'express';
import { Model, Types } from 'mongoose';
import { User, UserRole } from '../models/User.js';
import { recordAudit } from '../utils/audit.js';
import { verifyAccessToken } from '../utils/tokenService.js';
import { AppError, asyncHandler } from './errorHandler.js';

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        role: UserRole;
        username: string;
      };
    }
  }
}

export const requireAuth = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  const token = header.slice(7).trim();
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new AppError('Session expired or invalid token', 401, 'TOKEN_INVALID');
  }

  const user = await User.findById(decoded.sub).select('_id role username isActive').lean();
  if (!user || !user.isActive) {
    throw new AppError('Account unavailable', 401, 'ACCOUNT_UNAVAILABLE');
  }

  req.authUser = {
    id: user._id.toString(),
    role: user.role,
    username: user.username,
  };

  next();
});

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!roles.includes(req.authUser.role)) {
      recordAudit(req, 'UNAUTHORIZED_ACCESS', req.authUser.id, { path: req.originalUrl, requiredRoles: roles });
      next(new AppError('Insufficient permissions', 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
}

export function requireOwnership<T extends { userId: Types.ObjectId }>(
  model: Model<T>,
  paramKey = 'id'
) {
  return asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
    const resourceId = String(req.params[paramKey] || '');
    if (!Types.ObjectId.isValid(resourceId)) {
      throw new AppError('Invalid resource identifier', 400, 'INVALID_ID');
    }

    const doc = await model.findById(resourceId).select('userId').lean();
    if (!doc) {
      throw new AppError('Resource not found', 404, 'NOT_FOUND');
    }

    if (doc.userId.toString() !== req.authUser?.id && req.authUser?.role !== 'admin') {
      recordAudit(req, 'UNAUTHORIZED_ACCESS', req.authUser?.id, {
        resourceId,
        model: model.modelName,
      });
      throw new AppError('You do not have access to this resource', 403, 'FORBIDDEN');
    }

    next();
  });
}
