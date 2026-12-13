import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { RateLimiterSet } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { AgentWorkflowRun } from '../models/AgentWorkflowRun.js';
import { getGlobalSettings } from '../models/PlatformSetting.js';
import { User } from '../models/User.js';
import { AGENT_BLUEPRINTS, runAgenticWorkflow } from '../services/agenticEngine.js';

const runAgentSchema = z
  .object({
    goal: z.string().trim().min(4, 'Enter at least 4 characters describing your goal').max(2000),
    workflowType: z.string().trim().min(2).max(80).optional().default('custom-agent'),
    pattern: z
      .enum(['orchestrator-workers', 'evaluator-optimizer', 'prompt-chaining', 'tool-augmented-router'])
      .optional(),
  })
  .strict();

export function createAgentRouter(limiters: RateLimiterSet): Router {
  const router = Router();

  router.get(
    '/blueprints',
    asyncHandler(async (_req, res) => {
      res.json({ blueprints: AGENT_BLUEPRINTS });
    })
  );

  router.use(requireAuth);

  router.get(
    '/history',
    asyncHandler(async (req, res) => {
      const runs = await AgentWorkflowRun.find({ userId: req.authUser!.id })
        .sort({ createdAt: -1 })
        .limit(15)
        .lean();
      res.json({ runs });
    })
  );

  router.post(
    '/run',
    limiters.aiLimiter,
    validate({ body: runAgentSchema }),
    asyncHandler(async (req, res) => {
      const user = await User.findById(req.authUser!.id);
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      const settings = await getGlobalSettings();
      const isPaidOrAdmin = user.role === 'admin' || user.plan === 'pro' || user.plan === 'team';
      if (!isPaidOrAdmin && (user.agentRunsUsed ?? 0) >= settings.freeAgentRunsLimit) {
        throw new AppError(
          `Free tier limit of ${settings.freeAgentRunsLimit} Agent runs reached. Upgrade to Pro for unlimited Orchestrator workflows.`,
          402,
          'AGENT_QUOTA_EXCEEDED'
        );
      }

      const { goal, workflowType, pattern } = req.body as z.infer<typeof runAgentSchema>;
      const run = await runAgenticWorkflow({
        user,
        goal,
        workflowType,
        preferredPattern: pattern,
      });

      user.agentRunsUsed = (user.agentRunsUsed ?? 0) + 1;
      await user.save();

      res.status(201).json({
        run,
        quota: {
          used: user.agentRunsUsed,
          limit: isPaidOrAdmin ? null : settings.freeAgentRunsLimit,
          unlimited: isPaidOrAdmin,
        },
      });
    })
  );

  return router;
}
