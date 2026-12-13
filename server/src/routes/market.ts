import { Router } from 'express';
import { getTopDemandSkills } from '../config/redis.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { MarketJob } from '../models/MarketJob.js';
import { syncLiveJobMarket } from '../services/marketService.js';

export function createMarketRouter(): Router {
  const router = Router();

  router.get(
    '/pulse',
    asyncHandler(async (req, res) => {
      const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const filter: Record<string, unknown> = {};
      if (role && role !== 'all') {
        filter.roleSlug = role;
      }
      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { title: { $regex: escaped, $options: 'i' } },
          { company: { $regex: escaped, $options: 'i' } },
          { requiredSkills: { $regex: escaped, $options: 'i' } },
        ];
      }

      const [trendingSkills, jobs, totalJobs] = await Promise.all([
        getTopDemandSkills(15),
        MarketJob.find(filter).sort({ postedAt: -1 }).limit(24).lean(),
        MarketJob.countDocuments(),
      ]);

      res.json({
        updatedAt: new Date().toISOString(),
        totalJobs,
        trendingSkills,
        jobs,
      });
    })
  );

  router.post(
    '/sync',
    requireAuth,
    asyncHandler(async (_req, res) => {
      const result = await syncLiveJobMarket();
      res.json({ ok: true, ...result });
    })
  );

  return router;
}
