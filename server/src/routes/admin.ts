import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { AgentWorkflowRun } from '../models/AgentWorkflowRun.js';
import { Analysis } from '../models/Analysis.js';
import { AuditLog } from '../models/AuditLog.js';
import { AutomationTask, AutomationTaskType, ensureDefaultAutomationTasks } from '../models/AutomationTask.js';
import { Challenge } from '../models/Challenge.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { EmailLog } from '../models/EmailLog.js';
import { InterviewCampaign } from '../models/InterviewCampaign.js';
import { InterviewSession } from '../models/InterviewSession.js';
import { MarketJob } from '../models/MarketJob.js';
import { Payment } from '../models/Payment.js';
import { getGlobalSettings } from '../models/PlatformSetting.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { incrementSkillDemand } from '../config/redis.js';
import { buildAdminReports, executeAutomationTask, ReportGranularity } from '../services/adminAnalyticsService.js';
import { broadcastSystemUpdateEmail, dispatchSkillMatchedJobDigests } from '../services/jobAlertService.js';
import { generateInterviewFollowUp } from '../services/kodaAgent.js';
import { syncLiveJobMarket } from '../services/marketService.js';
import { recordAudit } from '../utils/audit.js';

const updateUserSchema = z
  .object({
    role: z.enum(['user', 'mentor', 'admin']).optional(),
    isActive: z.boolean().optional(),
    plan: z.enum(['free', 'pro', 'team']).optional(),
    planStatus: z.enum(['active', 'past_due', 'canceled']).optional(),
  })
  .strict();

const grantPlanSchema = z
  .object({
    userId: z.string().min(1),
    plan: z.enum(['pro', 'team']),
    billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
    amountCents: z.coerce.number().int().min(0).max(500000).default(0),
    notes: z.string().trim().max(300).optional().default('Granted via Admin Console'),
  })
  .strict();

const updateContactSchema = z
  .object({
    status: z.enum(['open', 'in_progress', 'resolved']).optional(),
    adminReply: z.string().trim().max(2000).optional(),
  })
  .strict();

const updateSettingsSchema = z
  .object({
    maintenanceMode: z.boolean().optional(),
    allowRegistrations: z.boolean().optional(),
    freeAgentRunsLimit: z.coerce.number().int().min(1).max(500).optional(),
    proMonthlyPriceUsd: z.coerce.number().int().min(1).max(999).optional(),
    teamMonthlyPriceUsd: z.coerce.number().int().min(1).max(2999).optional(),
    agentDefaultModel: z.string().trim().min(3).max(80).optional(),
    featuredAnnouncement: z.string().trim().max(240).optional(),
  })
  .strict();

const createChallengeSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    domain: z.enum(['sql', 'python', 'javascript', 'java', 'cpp', 'algorithms', 'data-structures', 'react', 'system-design', 'ai']),
    subdomain: z.string().trim().min(2).max(80).default('Core'),
    skillTier: z.enum(['Basic', 'Intermediate', 'Advanced']).default('Basic'),
    difficulty: z.enum(['Easy', 'Medium', 'Hard']),
    maxScore: z.coerce.number().int().min(5).max(250).default(25),
    shortDescription: z.string().trim().min(10).max(300),
    promptMarkdown: z.string().trim().min(20).max(8000),
    supportedLanguages: z.array(z.string().trim().min(1)).min(1),
    starterCode: z.record(z.string(), z.string()),
    hints: z.array(z.string()).default([]),
  })
  .strict();

const createJobSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    roleSlug: z.string().trim().min(2).max(60).default('software-engineer'),
    company: z.string().trim().min(2).max(120),
    location: z.string().trim().min(2).max(120).default('Remote'),
    remote: z.boolean().default(true),
    salaryRange: z.string().trim().max(80).default('Market Standard'),
    descriptionSnippet: z.string().trim().min(10).max(600),
    requiredSkills: z.array(z.string().trim().min(1)).min(1),
    url: z.string().trim().url().default('https://skilltwin.dev/studio/market'),
  })
  .strict();

const createCampaignSchema = z
  .object({
    title: z.string().trim().min(3).max(140),
    track: z.enum(['technical-screen', 'coding', 'system-design', 'ai-fluency']),
    targetRole: z.string().trim().min(2).max(120),
    difficulty: z.enum(['Easy', 'Medium', 'Hard']).default('Medium'),
    durationMinutes: z.coerce.number().int().min(10).max(120).default(30),
    openingPrompt: z.string().trim().min(15).max(2000),
    evaluationCriteria: z.array(z.string().trim().min(2)).default([]),
    isAutomated: z.boolean().default(true),
  })
  .strict();

export function createAdminRouter(): Router {
  const router = Router();

  router.use(requireAuth, requireRole('admin'));

  router.get(
    '/overview',
    asyncHandler(async (_req, res) => {
      const [
        totalUsers,
        activeUsers,
        proUsers,
        teamUsers,
        totalAnalyses,
        totalChallenges,
        totalSubmissions,
        totalMarketJobs,
        totalAgentRuns,
        openContacts,
        paidPayments,
        refundedPayments,
        recentUsers,
        recentAuditLogs,
      ] = await Promise.all([
        User.countDocuments(),
        User.countDocuments({ isActive: true }),
        User.countDocuments({ plan: 'pro' }),
        User.countDocuments({ plan: 'team' }),
        Analysis.countDocuments(),
        Challenge.countDocuments(),
        Submission.countDocuments(),
        MarketJob.countDocuments(),
        AgentWorkflowRun.countDocuments(),
        ContactMessage.countDocuments({ status: { $ne: 'resolved' } }),
        Payment.find({ status: 'paid' }).select('amountCents plan billingCycle createdAt').lean(),
        Payment.countDocuments({ status: 'refunded' }),
        User.find({}).sort({ createdAt: -1 }).limit(6).select('email username role plan isActive createdAt profile.fullName').lean(),
        AuditLog.find({}).sort({ createdAt: -1 }).limit(10).lean(),
      ]);

      const totalRevenueCents = paidPayments.reduce((sum, p) => sum + (p.amountCents || 0), 0);
      const mrrCents = paidPayments.reduce((sum, p) => {
        if (p.billingCycle === 'annual') return sum + Math.round((p.amountCents || 0) / 12);
        return sum + (p.amountCents || 0);
      }, 0);

      res.json({
        kpis: {
          totalUsers,
          activeUsers,
          proUsers,
          teamUsers,
          totalAnalyses,
          totalChallenges,
          totalSubmissions,
          totalMarketJobs,
          totalAgentRuns,
          openContacts,
          totalRevenueUsd: Number((totalRevenueCents / 100).toFixed(2)),
          mrrUsd: Number((mrrCents / 100).toFixed(2)),
          paidPaymentsCount: paidPayments.length,
          refundedPaymentsCount: refundedPayments,
        },
        recentUsers,
        recentAuditLogs,
      });
    })
  );

  router.get(
    '/users',
    asyncHandler(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
      const plan = typeof req.query.plan === 'string' ? req.query.plan.trim() : '';

      const filter: Record<string, unknown> = {};
      if (role && role !== 'all') filter.role = role;
      if (plan && plan !== 'all') filter.plan = plan;
      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { email: { $regex: escaped, $options: 'i' } },
          { username: { $regex: escaped, $options: 'i' } },
          { 'profile.fullName': { $regex: escaped, $options: 'i' } },
        ];
      }

      const users = await User.find(filter)
        .sort({ createdAt: -1 })
        .limit(100)
        .select('email username role plan planStatus planExpiresAt agentRunsUsed isActive lastLoginAt createdAt profile')
        .lean();

      res.json({ users });
    })
  );

  router.patch(
    '/users/:id',
    validate({ body: updateUserSchema }),
    asyncHandler(async (req, res) => {
      const targetId = String(req.params.id);
      const updates = req.body as z.infer<typeof updateUserSchema>;

      if (targetId === req.authUser!.id && (updates.isActive === false || (updates.role && updates.role !== 'admin'))) {
        throw new AppError('You cannot suspend or demote your own active admin account.', 400, 'SELF_LOCK_PREVENTED');
      }

      const user = await User.findByIdAndUpdate(targetId, { $set: updates }, { new: true }).select(
        'email username role plan planStatus isActive profile'
      );
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'UPDATE_USER',
        targetUserId: targetId,
        updates,
      });

      res.json({ user });
    })
  );

  router.get(
    '/payments',
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const filter: Record<string, unknown> = {};
      if (status && status !== 'all') filter.status = status;
      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { userEmail: { $regex: escaped, $options: 'i' } },
          { transactionId: { $regex: escaped, $options: 'i' } },
          { invoiceNumber: { $regex: escaped, $options: 'i' } },
        ];
      }

      const payments = await Payment.find(filter).sort({ createdAt: -1 }).limit(100).lean();
      res.json({ payments });
    })
  );

  router.post(
    '/payments/grant',
    validate({ body: grantPlanSchema }),
    asyncHandler(async (req, res) => {
      const { userId, plan, billingCycle, amountCents, notes } = req.body as z.infer<typeof grantPlanSchema>;
      const targetUser = await User.findById(userId);
      if (!targetUser) throw new AppError('Target user not found', 404, 'NOT_FOUND');

      const stamp = Date.now().toString().slice(-6);
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();

      const payment = await Payment.create({
        userId: targetUser._id,
        userEmail: targetUser.email,
        userName: targetUser.profile.fullName || targetUser.username,
        plan,
        billingCycle,
        amountCents,
        currency: 'USD',
        status: 'paid',
        provider: 'manual-admin',
        transactionId: `TXN-ADM-${stamp}-${rand}`,
        invoiceNumber: `INV-ADM-${stamp}-${rand}`,
        notes,
      });

      const days = billingCycle === 'annual' ? 365 : 30;
      targetUser.plan = plan;
      targetUser.planStatus = 'active';
      targetUser.planExpiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      await targetUser.save();

      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'GRANT_SUBSCRIPTION',
        targetUserId: targetUser._id.toString(),
        plan,
        invoiceNumber: payment.invoiceNumber,
      });

      res.status(201).json({ payment, userPlan: targetUser.plan });
    })
  );

  router.post(
    '/payments/:id/refund',
    asyncHandler(async (req, res) => {
      const payment = await Payment.findById(String(req.params.id));
      if (!payment) throw new AppError('Payment record not found', 404, 'NOT_FOUND');
      if (payment.status === 'refunded') {
        throw new AppError('Payment is already refunded', 400, 'ALREADY_REFUNDED');
      }

      payment.status = 'refunded';
      payment.refundedAt = new Date();
      await payment.save();

      await User.findByIdAndUpdate(payment.userId, {
        $set: { plan: 'free', planStatus: 'canceled', planExpiresAt: null },
      });

      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'REFUND_PAYMENT',
        paymentId: payment._id.toString(),
        invoiceNumber: payment.invoiceNumber,
      });

      res.json({ payment });
    })
  );

  router.get(
    '/contacts',
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const filter = status && status !== 'all' ? { status } : {};
      const contacts = await ContactMessage.find(filter).sort({ createdAt: -1 }).limit(100).lean();
      res.json({ contacts });
    })
  );

  router.patch(
    '/contacts/:id',
    validate({ body: updateContactSchema }),
    asyncHandler(async (req, res) => {
      const updates = req.body as z.infer<typeof updateContactSchema>;
      const contact = await ContactMessage.findByIdAndUpdate(
        String(req.params.id),
        { $set: { ...updates, respondedBy: req.authUser!.username } },
        { new: true }
      );
      if (!contact) throw new AppError('Contact ticket not found', 404, 'NOT_FOUND');

      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'UPDATE_CONTACT',
        ticketCode: contact.ticketCode,
        status: contact.status,
      });

      res.json({ contact });
    })
  );

  router.get(
    '/challenges',
    asyncHandler(async (_req, res) => {
      const challenges = await Challenge.find({})
        .sort({ domain: 1, order: 1 })
        .select('slug title domain subdomain skillTier difficulty maxScore')
        .lean();
      res.json({ challenges });
    })
  );

  router.post(
    '/challenges',
    validate({ body: createChallengeSchema }),
    asyncHandler(async (req, res) => {
      const payload = req.body as z.infer<typeof createChallengeSchema>;
      const baseSlug = payload.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
      const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

      const challenge = await Challenge.create({
        ...payload,
        slug,
        constraints: [],
        testCases: [],
        order: 99,
      });

      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'CREATE_CHALLENGE',
        slug: challenge.slug,
      });

      res.status(201).json({ challenge });
    })
  );

  router.delete(
    '/challenges/:id',
    asyncHandler(async (req, res) => {
      const deleted = await Challenge.findByIdAndDelete(String(req.params.id));
      if (!deleted) throw new AppError('Challenge not found', 404, 'NOT_FOUND');
      res.json({ ok: true });
    })
  );

  router.get(
    '/settings',
    asyncHandler(async (_req, res) => {
      const settings = await getGlobalSettings();
      res.json({ settings });
    })
  );

  router.put(
    '/settings',
    validate({ body: updateSettingsSchema }),
    asyncHandler(async (req, res) => {
      const updates = req.body as z.infer<typeof updateSettingsSchema>;
      const settings = await getGlobalSettings();
      Object.assign(settings, updates, { updatedBy: req.authUser!.username });
      await settings.save();

      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'UPDATE_PLATFORM_SETTINGS',
        updates,
      });

      res.json({ settings });
    })
  );

  router.get(
    '/audit-logs',
    asyncHandler(async (_req, res) => {
      const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(60).lean();
      res.json({ logs });
    })
  );

  router.post(
    '/market-sync',
    asyncHandler(async (req, res) => {
      const result = await syncLiveJobMarket();
      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, { action: 'MANUAL_MARKET_SYNC', result });
      res.json({ ok: true, ...result });
    })
  );

  // Weekly / Monthly / Yearly Reports & Aggregated Statistics
  router.get(
    '/reports',
    asyncHandler(async (req, res) => {
      const raw = typeof req.query.granularity === 'string' ? req.query.granularity : 'monthly';
      const granularity: ReportGranularity =
        raw === 'weekly' || raw === 'yearly' ? raw : 'monthly';
      const report = await buildAdminReports(granularity);
      res.json(report);
    })
  );

  // Detailed User Records Inspector
  router.get(
    '/users/:id/records',
    asyncHandler(async (req, res) => {
      const targetId = String(req.params.id);
      const [user, analyses, interviews, agentRuns, payments, submissions] = await Promise.all([
        User.findById(targetId).select('-passwordHash -failedLoginAttempts -lockUntil').lean(),
        Analysis.find({ userId: targetId }).sort({ createdAt: -1 }).limit(10).lean(),
        InterviewSession.find({ userId: targetId }).sort({ createdAt: -1 }).limit(10).lean(),
        AgentWorkflowRun.find({ userId: targetId }).sort({ createdAt: -1 }).limit(10).lean(),
        Payment.find({ userId: targetId }).sort({ createdAt: -1 }).limit(10).lean(),
        Submission.find({ userId: targetId }).sort({ createdAt: -1 }).limit(10).lean(),
      ]);
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
      res.json({ user, analyses, interviews, agentRuns, payments, submissions });
    })
  );

  // Direct Job Postings Manager
  router.get(
    '/jobs',
    asyncHandler(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const filter: Record<string, unknown> = {};
      if (q) {
        const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { title: { $regex: escaped, $options: 'i' } },
          { company: { $regex: escaped, $options: 'i' } },
          { requiredSkills: { $regex: escaped, $options: 'i' } },
        ];
      }
      const jobs = await MarketJob.find(filter).sort({ postedAt: -1 }).limit(100).lean();
      res.json({ jobs });
    })
  );

  router.post(
    '/jobs',
    validate({ body: createJobSchema }),
    asyncHandler(async (req, res) => {
      const payload = req.body as z.infer<typeof createJobSchema>;
      const externalId = `admin:${Date.now()}:${crypto.randomBytes(3).toString('hex')}`;
      const job = await MarketJob.create({
        ...payload,
        externalId,
        platform: 'Skill-Twin Direct',
        postedAt: new Date(),
      });
      for (const skill of payload.requiredSkills) {
        await incrementSkillDemand(skill, 1);
      }
      void dispatchSkillMatchedJobDigests({ onlyInstant: true, jobs: [job] }).catch(() => {});
      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'CREATE_JOB_POSTING',
        jobId: job._id.toString(),
        title: job.title,
      });
      res.status(201).json({ job });
    })
  );

  router.delete(
    '/jobs/:id',
    asyncHandler(async (req, res) => {
      const deleted = await MarketJob.findByIdAndDelete(String(req.params.id));
      if (!deleted) throw new AppError('Job posting not found', 404, 'NOT_FOUND');
      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, { action: 'DELETE_JOB_POSTING', jobId: deleted._id.toString() });
      res.json({ ok: true });
    })
  );

  // Automated Tasks Scheduler & Runner
  router.get(
    '/tasks',
    asyncHandler(async (_req, res) => {
      const tasks = await ensureDefaultAutomationTasks();
      res.json({ tasks });
    })
  );

  router.patch(
    '/tasks/:key',
    asyncHandler(async (req, res) => {
      const key = String(req.params.key) as AutomationTaskType;
      const body = req.body as { enabled?: boolean; scheduleLabel?: string };
      const task = await AutomationTask.findOneAndUpdate(
        { key },
        {
          $set: {
            ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
            ...(typeof body.scheduleLabel === 'string' && body.scheduleLabel.trim()
              ? { scheduleLabel: body.scheduleLabel.trim() }
              : {}),
          },
        },
        { new: true }
      );
      if (!task) throw new AppError('Automation task not found', 404, 'NOT_FOUND');
      res.json({ task });
    })
  );

  router.post(
    '/tasks/:key/run',
    asyncHandler(async (req, res) => {
      const key = String(req.params.key) as AutomationTaskType;
      const task = await executeAutomationTask(key);
      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, { action: 'RUN_AUTOMATION_TASK', key, summary: task.lastSummary });
      res.json({ task });
    })
  );

  // Automated Interview System & Candidate Records
  router.get(
    '/interviews',
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const filter = status && status !== 'all' ? { status } : {};
      const sessions = await InterviewSession.find(filter)
        .populate('userId', 'email username profile.fullName profile.targetRole')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean();
      res.json({ sessions });
    })
  );

  router.post(
    '/interviews/:id/auto-grade',
    asyncHandler(async (req, res) => {
      const session = await InterviewSession.findById(String(req.params.id));
      if (!session) throw new AppError('Interview session not found', 404, 'NOT_FOUND');

      const candidateMsgs = session.messages.filter((m) => m.role === 'candidate');
      const lastCandidate = candidateMsgs[candidateMsgs.length - 1]?.content || 'Automated admin audit completed.';
      const evaluation = await generateInterviewFollowUp({
        track: session.track,
        targetRole: session.targetRole,
        history: session.messages.map((m) => ({ role: m.role, content: m.content })),
        candidateAnswer: lastCandidate,
        finish: true,
      });

      session.status = 'completed';
      session.overallScore = evaluation.overallScore ?? 78;
      if (evaluation.rubric) session.rubric = evaluation.rubric;
      session.feedbackSummary = evaluation.reply;
      await session.save();

      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'AUTO_GRADE_INTERVIEW',
        sessionId: session._id.toString(),
        overallScore: session.overallScore,
      });

      res.json({ session });
    })
  );

  router.delete(
    '/interviews/:id',
    asyncHandler(async (req, res) => {
      const deleted = await InterviewSession.findByIdAndDelete(String(req.params.id));
      if (!deleted) throw new AppError('Interview session not found', 404, 'NOT_FOUND');
      res.json({ ok: true });
    })
  );

  router.get(
    '/interview-campaigns',
    asyncHandler(async (_req, res) => {
      const campaigns = await InterviewCampaign.find({}).sort({ createdAt: -1 }).lean();
      res.json({ campaigns });
    })
  );

  router.post(
    '/interview-campaigns',
    validate({ body: createCampaignSchema }),
    asyncHandler(async (req, res) => {
      const payload = req.body as z.infer<typeof createCampaignSchema>;
      const campaign = await InterviewCampaign.create({
        ...payload,
        createdBy: req.authUser!.username,
      });
      recordAudit(req, 'ADMIN_ACTION', req.authUser!.id, {
        action: 'CREATE_INTERVIEW_CAMPAIGN',
        title: campaign.title,
      });
      res.status(201).json({ campaign });
    })
  );

  router.patch(
    '/interview-campaigns/:id',
    asyncHandler(async (req, res) => {
      const body = req.body as { isActive?: boolean; isAutomated?: boolean };
      const campaign = await InterviewCampaign.findByIdAndUpdate(
        String(req.params.id),
        {
          $set: {
            ...(typeof body.isActive === 'boolean' ? { isActive: body.isActive } : {}),
            ...(typeof body.isAutomated === 'boolean' ? { isAutomated: body.isAutomated } : {}),
          },
        },
        { new: true }
      );
      if (!campaign) throw new AppError('Campaign not found', 404, 'NOT_FOUND');
      res.json({ campaign });
    })
  );

  router.delete(
    '/interview-campaigns/:id',
    asyncHandler(async (req, res) => {
      const deleted = await InterviewCampaign.findByIdAndDelete(String(req.params.id));
      if (!deleted) throw new AppError('Campaign not found', 404, 'NOT_FOUND');
      res.json({ ok: true });
    })
  );

  // Admin Nodemailer Broadcasts, Skill-Matched Job Digests & Email Logs
  router.get(
    '/emails/logs',
    asyncHandler(async (_req, res) => {
      const logs = await EmailLog.find({}).sort({ createdAt: -1 }).limit(60).lean();
      res.json({ logs });
    })
  );

  router.post(
    '/emails/system-update',
    validate({
      body: z
        .object({
          headline: z.string().trim().min(4).max(140),
          message: z.string().trim().min(10).max(4000),
          audience: z.enum(['all_opted_in', 'pro_and_team']).default('all_opted_in'),
          ctaUrl: z.string().trim().url().optional(),
        })
        .strict(),
    }),
    asyncHandler(async (req, res) => {
      const payload = req.body as {
        headline: string;
        message: string;
        audience: 'all_opted_in' | 'pro_and_team';
        ctaUrl?: string;
      };
      const result = await broadcastSystemUpdateEmail(payload);
      recordAudit(req, 'EMAIL_BROADCAST', req.authUser!.id, {
        type: 'system_update',
        headline: payload.headline,
        ...result,
      });
      res.json({ ok: true, ...result });
    })
  );

  router.post(
    '/emails/job-digest',
    asyncHandler(async (req, res) => {
      const result = await dispatchSkillMatchedJobDigests();
      recordAudit(req, 'EMAIL_BROADCAST', req.authUser!.id, {
        type: 'job_digest',
        ...result,
      });
      res.json({ ok: true, ...result });
    })
  );

  return router;
}
