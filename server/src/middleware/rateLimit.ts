import { NextFunction, Request, RequestHandler, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { createUpstashLimiter } from '../lib/redis.js';

export interface RateLimiterSet {
  apiLimiter: RequestHandler;
  authLimiter: RequestHandler;
  uploadLimiter: RequestHandler;
  codeRunLimiter: RequestHandler;
  aiLimiter: RequestHandler;
}

function buildMiddleware(
  prefix: string,
  maxRequests: number,
  windowMs: number,
  upstashWindow: `${number} ${'s' | 'm' | 'h' | 'd'}`,
  code: string,
  message: string
): RequestHandler {
  const upstashLimiter = env.NODE_ENV === 'test' ? null : createUpstashLimiter(prefix, maxRequests, upstashWindow);

  if (upstashLimiter) {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const identifier = req.authUser?.id || req.ip || 'anonymous';
        const { success, limit, remaining, reset } = await upstashLimiter.limit(identifier);
        res.setHeader('X-RateLimit-Limit', String(limit));
        res.setHeader('X-RateLimit-Remaining', String(remaining));
        res.setHeader('X-RateLimit-Reset', String(reset));

        if (!success) {
          res.status(429).json({ error: { code, message } });
          return;
        }
        next();
      } catch {
        // Fail open if remote Redis times out so users are never locked out
        next();
      }
    };
  }

  return rateLimit({
    windowMs,
    max: maxRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code, message } },
  });
}

export function createRateLimiters(): RateLimiterSet {
  return {
    apiLimiter: buildMiddleware(
      'api',
      600,
      15 * 60 * 1000,
      '15 m',
      'RATE_LIMITED',
      'Too many requests. Please slow down.'
    ),
    authLimiter: buildMiddleware(
      'auth',
      25,
      15 * 60 * 1000,
      '15 m',
      'AUTH_RATE_LIMITED',
      'Too many authentication attempts. Try again in 15 minutes.'
    ),
    uploadLimiter: buildMiddleware(
      'upload',
      30,
      60 * 60 * 1000,
      '1 h',
      'UPLOAD_RATE_LIMITED',
      'Upload limit reached. Try again later.'
    ),
    codeRunLimiter: buildMiddleware(
      'coderun',
      30,
      60 * 1000,
      '1 m',
      'SANDBOX_RATE_LIMITED',
      'Code execution rate limit reached. Wait a few seconds.'
    ),
    aiLimiter: buildMiddleware(
      'ai',
      25,
      60 * 1000,
      '1 m',
      'AI_RATE_LIMITED',
      'AI assistant rate limit reached. Please wait a moment.'
    ),
  };
}
