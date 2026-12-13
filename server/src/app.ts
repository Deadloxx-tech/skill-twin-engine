import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import hpp from 'hpp';
import { allowedOrigins, env } from './config/env.js';
import { AppError, errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRateLimiters } from './middleware/rateLimit.js';
import { createAdminRouter } from './routes/admin.js';
import { createAgentRouter } from './routes/agent.js';
import { createArenaRouter } from './routes/arena.js';
import { createAuthRouter } from './routes/auth.js';
import { createBillingRouter } from './routes/billing.js';
import { createMarketRouter } from './routes/market.js';
import { createPublicRouter } from './routes/public.js';
import { createStudioRouter } from './routes/studio.js';
import { sanitizeInputs } from './utils/sanitize.js';

export function createApp(): Express {
  const app = express();
  const limiters = createRateLimiters();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdn.jsdelivr.net'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdn.jsdelivr.net', 'data:'],
          workerSrc: ["'self'", 'blob:', 'https://cdn.jsdelivr.net'],
          connectSrc: ["'self'", ...allowedOrigins, 'ws:', 'wss:', 'https://cdn.jsdelivr.net'],
          imgSrc: ["'self'", 'data:', 'https:'],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const host = req.get('host');
      const isSameHost = Boolean(origin && host && (origin === `https://${host}` || origin === `http://${host}`));
      const isVercelProject =
        env.SERVE_CLIENT === 'true' &&
        Boolean(origin && /^https:\/\/skill-twin-engine(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin));
      const isDevTunnel =
        env.NODE_ENV === 'development' &&
        Boolean(origin && /^https:\/\/(?:[a-z0-9-]+\.)+(trycloudflare\.com|loca\.lt|lhr\.life|pinggy\.link)$/i.test(origin));
      const allowed = !origin || allowedOrigins.includes(origin) || isSameHost || isVercelProject || isDevTunnel;
      callback(allowed ? null : new AppError('Origin not allowed by CORS', 403, 'CORS_BLOCKED'), {
        origin: allowed,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
      });
    })
  );

  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(hpp());
  app.use(sanitizeInputs);

  app.get('/api/v1/health', (_req, res) => {
    res.json({ ok: true, service: 'skill-twin-api', version: '2.0.0', timestamp: new Date().toISOString() });
  });

  app.use('/api/v1', limiters.apiLimiter);
  app.use('/api/v1/public', createPublicRouter());
  app.use('/api/v1/auth', limiters.authLimiter, createAuthRouter());
  app.use('/api/v1/billing', createBillingRouter());
  app.use('/api/v1/agent', createAgentRouter(limiters));
  app.use('/api/v1/admin', createAdminRouter());
  app.use('/api/v1/studio', createStudioRouter(limiters));
  app.use('/api/v1/market', createMarketRouter());
  app.use('/api/v1/arena', createArenaRouter(limiters));

  if (env.SERVE_CLIENT === 'true') {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const clientDistDir = path.resolve(__dirname, '../../client/dist');
    const indexHtml = path.join(clientDistDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      app.use(express.static(clientDistDir, { maxAge: '7d' }));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) {
          next();
          return;
        }
        res.sendFile(indexHtml);
      });
    }
  }

  app.use('/api', notFoundHandler);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
