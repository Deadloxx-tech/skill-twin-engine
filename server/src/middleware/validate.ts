import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { AppError } from './errorHandler.js';

interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params);
      if (!parsed.success) {
        next(new AppError('Invalid URL parameters', 400, 'VALIDATION_ERROR', parsed.error.flatten().fieldErrors));
        return;
      }
      req.params = parsed.data;
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query);
      if (!parsed.success) {
        next(new AppError('Invalid query parameters', 400, 'VALIDATION_ERROR', parsed.error.flatten().fieldErrors));
        return;
      }
      req.query = parsed.data;
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body);
      if (!parsed.success) {
        next(new AppError('Invalid request payload', 400, 'VALIDATION_ERROR', parsed.error.flatten().fieldErrors));
        return;
      }
      req.body = parsed.data;
    }

    next();
  };
}
