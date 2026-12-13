import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { Challenge } from '../models/Challenge.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { MarketJob } from '../models/MarketJob.js';
import { getGlobalSettings } from '../models/PlatformSetting.js';
import { RoleBenchmark } from '../models/RoleBenchmark.js';

const contactSchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your name').max(100),
    email: z.string().trim().email('Please enter a valid email').max(150).transform((v) => v.toLowerCase()),
    category: z.enum(['support', 'enterprise', 'partnership', 'feedback']).default('support'),
    subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(160),
    message: z.string().trim().min(10, 'Message must be at least 10 characters').max(4000),
  })
  .strict();

export function createPublicRouter(): Router {
  const router = Router();

  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      const [rolesCount, challengesCount, marketJobsCount, settings] = await Promise.all([
        RoleBenchmark.countDocuments(),
        Challenge.countDocuments({ isPublished: true }),
        MarketJob.countDocuments(),
        getGlobalSettings(),
      ]);

      res.json({
        rolesCount,
        challengesCount,
        marketJobsCount,
        settings: {
          maintenanceMode: settings.maintenanceMode,
          allowRegistrations: settings.allowRegistrations,
          freeAgentRunsLimit: settings.freeAgentRunsLimit,
          proMonthlyPriceUsd: settings.proMonthlyPriceUsd,
          teamMonthlyPriceUsd: settings.teamMonthlyPriceUsd,
          featuredAnnouncement: settings.featuredAnnouncement,
        },
      });
    })
  );

  router.post(
    '/contact',
    validate({ body: contactSchema }),
    asyncHandler(async (req, res) => {
      const payload = req.body as z.infer<typeof contactSchema>;
      const ticketCode = `ST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const doc = await ContactMessage.create({
        ticketCode,
        name: payload.name,
        email: payload.email,
        category: payload.category,
        subject: payload.subject,
        message: payload.message,
      });

      res.status(201).json({
        ok: true,
        ticket: {
          id: doc._id.toString(),
          ticketCode: doc.ticketCode,
          status: doc.status,
          createdAt: doc.createdAt,
        },
      });
    })
  );

  return router;
}
