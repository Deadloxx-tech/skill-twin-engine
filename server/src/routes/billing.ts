import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { Payment } from '../models/Payment.js';
import { getGlobalSettings } from '../models/PlatformSetting.js';
import { User } from '../models/User.js';
import { recordAudit } from '../utils/audit.js';

const checkoutSchema = z
  .object({
    plan: z.enum(['pro', 'team']),
    billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
    provider: z.enum(['stripe-sim', 'razorpay-sim']).default('stripe-sim'),
  })
  .strict();

export function createBillingRouter(): Router {
  const router = Router();

  router.get(
    '/plans',
    asyncHandler(async (_req, res) => {
      const settings = await getGlobalSettings();
      const proMonthly = settings.proMonthlyPriceUsd;
      const teamMonthly = settings.teamMonthlyPriceUsd;

      res.json({
        plans: [
          {
            id: 'free',
            name: 'Free Starter',
            monthlyUsd: 0,
            annualUsd: 0,
            description: 'Essential Skill-Twin benchmarks, Practice Arena tracks, and bounded Agent runs.',
            features: [
              'Unlimited Career Studio role gap analyses',
              'Access to SQL, JS & multi-language Arena sandboxes',
              'Real-time WebSocket Job Market Pulse',
              `${settings.freeAgentRunsLimit} Anthropic-style Agentic AI runs`,
            ],
          },
          {
            id: 'pro',
            name: 'Skill-Twin Pro',
            monthlyUsd: proMonthly,
            annualUsd: Math.round(proMonthly * 12 * 0.8),
            description: 'Unlimited Agentic AI Orchestrator workflows, Mock Interviews, and priority market alerts.',
            features: [
              'Unlimited Orchestrator-Workers & Evaluator-Optimizer Agent runs',
              'AI Mock Interviews with detailed scoring rubrics',
              'Custom work-automation blueprint exports',
              'Priority Redis live job stream & skill forecasts',
            ],
          },
          {
            id: 'team',
            name: 'Team & Cohort',
            monthlyUsd: teamMonthly,
            annualUsd: Math.round(teamMonthly * 12 * 0.8),
            description: 'Shared engineering cohorts, benchmark analytics, and administrative controls.',
            features: [
              'Everything in Pro for your team or placement cohort',
              'Cohort readiness benchmarking & leaderboards',
              'Admin console & custom challenge authoring',
              'Dedicated enterprise onboarding & support SLA',
            ],
          },
        ],
      });
    })
  );

  router.get(
    '/my-payments',
    requireAuth,
    asyncHandler(async (req, res) => {
      const payments = await Payment.find({ userId: req.authUser!.id }).sort({ createdAt: -1 }).limit(25).lean();
      res.json({ payments });
    })
  );

  router.post(
    '/checkout',
    requireAuth,
    validate({ body: checkoutSchema }),
    asyncHandler(async (req, res) => {
      const { plan, billingCycle, provider } = req.body as z.infer<typeof checkoutSchema>;
      const user = await User.findById(req.authUser!.id);
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      const settings = await getGlobalSettings();
      const baseMonthly = plan === 'pro' ? settings.proMonthlyPriceUsd : settings.teamMonthlyPriceUsd;
      const totalUsd = billingCycle === 'annual' ? Math.round(baseMonthly * 12 * 0.8) : baseMonthly;
      const amountCents = totalUsd * 100;

      const stamp = Date.now().toString().slice(-6);
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      const transactionId = `TXN-ST-${stamp}-${rand}`;
      const invoiceNumber = `INV-ST-${stamp}-${rand}`;

      const payment = await Payment.create({
        userId: user._id,
        userEmail: user.email,
        userName: user.profile.fullName || user.username,
        plan,
        billingCycle,
        amountCents,
        currency: 'USD',
        status: 'paid',
        provider,
        transactionId,
        invoiceNumber,
        notes: `Skill-Twin ${plan.toUpperCase()} (${billingCycle}) upgrade`,
      });

      const durationDays = billingCycle === 'annual' ? 365 : 30;
      user.plan = plan;
      user.planStatus = 'active';
      user.planExpiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
      await user.save();

      recordAudit(req, 'PLAN_CHECKOUT', user._id, {
        action: 'PLAN_CHECKOUT',
        plan,
        billingCycle,
        amountCents,
        invoiceNumber,
      });

      res.status(201).json({
        ok: true,
        payment,
        subscription: {
          plan: user.plan,
          planStatus: user.planStatus,
          planExpiresAt: user.planExpiresAt,
        },
      });
    })
  );

  router.post(
    '/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await User.findById(req.authUser!.id);
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
      user.planStatus = 'canceled';
      await user.save();
      res.json({ ok: true, plan: user.plan, planStatus: user.planStatus });
    })
  );

  return router;
}
