import { NextFunction, Request, Response } from 'express';

function cleanValue(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map(cleanValue);
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (k.startsWith('$') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
        continue;
      }
      out[k.replace(/\./g, '_')] = cleanValue(v);
    }
    return out;
  }
  return val;
}

export function sanitizeInputs(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    req.body = cleanValue(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = cleanValue(req.params) as Record<string, string>;
  }
  next();
}
