import { PipelineStage } from 'mongoose';
import { getTopDemandSkills, incrementSkillDemand } from '../config/redis.js';
import { AgentWorkflowRun } from '../models/AgentWorkflowRun.js';
import { Analysis } from '../models/Analysis.js';
import { AutomationTask, AutomationTaskType, ensureDefaultAutomationTasks } from '../models/AutomationTask.js';
import { InterviewSession } from '../models/InterviewSession.js';
import { MarketJob } from '../models/MarketJob.js';
import { Payment } from '../models/Payment.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { generateInterviewFollowUp } from './kodaAgent.js';
import { dispatchSkillMatchedJobDigests } from './jobAlertService.js';
import { syncLiveJobMarket } from './marketService.js';

export type ReportGranularity = 'weekly' | 'monthly' | 'yearly';

interface PeriodBucket {
  key: string;
  label: string;
  users: number;
  revenueUsd: number;
  paidCount: number;
  analyses: number;
  agentRuns: number;
  interviews: number;
  submissions: number;
}

function getBucketSpecs(granularity: ReportGranularity): {
  since: Date;
  buckets: PeriodBucket[];
  formatKey: (d: Date) => string;
} {
  const now = new Date();
  const buckets: PeriodBucket[] = [];

  if (granularity === 'weekly') {
    const start = new Date(now);
    start.setUTCDate(start.getUTCDate() - 7 * 7);
    start.setUTCHours(0, 0, 0, 0);

    const getIsoWeekKey = (d: Date) => {
      const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      const dayNum = utc.getUTCDay() || 7;
      utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
      return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
    };

    for (let i = 7; i >= 0; i--) {
      const dt = new Date(now);
      dt.setUTCDate(dt.getUTCDate() - i * 7);
      const key = getIsoWeekKey(dt);
      const label = `W${key.split('-W')[1]} (${dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`;
      if (!buckets.some((b) => b.key === key)) {
        buckets.push({ key, label, users: 0, revenueUsd: 0, paidCount: 0, analyses: 0, agentRuns: 0, interviews: 0, submissions: 0 });
      }
    }
    return { since: start, buckets, formatKey: getIsoWeekKey };
  }

  if (granularity === 'yearly') {
    const start = new Date(Date.UTC(now.getUTCFullYear() - 3, 0, 1));
    const formatKey = (d: Date) => String(d.getUTCFullYear());
    for (let i = 3; i >= 0; i--) {
      const y = String(now.getUTCFullYear() - i);
      buckets.push({ key: y, label: y, users: 0, revenueUsd: 0, paidCount: 0, analyses: 0, agentRuns: 0, interviews: 0, submissions: 0 });
    }
    return { since: start, buckets, formatKey };
  }

  // monthly (last 6 months)
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const formatKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = formatKey(dt);
    const label = dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    buckets.push({ key, label, users: 0, revenueUsd: 0, paidCount: 0, analyses: 0, agentRuns: 0, interviews: 0, submissions: 0 });
  }
  return { since: start, buckets, formatKey };
}

export async function buildAdminReports(granularity: ReportGranularity) {
  const { since, buckets, formatKey } = getBucketSpecs(granularity);
  const bucketMap = new Map(buckets.map((b) => [b.key, b]));

  const [users, payments, analyses, agentRuns, interviews, submissions, topRolesAgg, trendingSkills, planAgg] =
    await Promise.all([
      User.find({ createdAt: { $gte: since } }).select('createdAt').lean(),
      Payment.find({ createdAt: { $gte: since } }).select('createdAt amountCents status').lean(),
      Analysis.find({ createdAt: { $gte: since } }).select('createdAt').lean(),
      AgentWorkflowRun.find({ createdAt: { $gte: since } }).select('createdAt').lean(),
      InterviewSession.find({ createdAt: { $gte: since } }).select('createdAt status overallScore').lean(),
      Submission.find({ createdAt: { $gte: since } }).select('createdAt verdict').lean(),
      User.aggregate([
        { $group: { _id: '$profile.targetRole', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ] as PipelineStage[]),
      getTopDemandSkills(10),
      User.aggregate([{ $group: { _id: '$plan', count: { $sum: 1 } } }] as PipelineStage[]),
    ]);

  for (const u of users) {
    const b = bucketMap.get(formatKey(new Date(u.createdAt)));
    if (b) b.users += 1;
  }
  for (const p of payments) {
    const b = bucketMap.get(formatKey(new Date(p.createdAt)));
    if (b && p.status === 'paid') {
      b.paidCount += 1;
      b.revenueUsd = Number((b.revenueUsd + (p.amountCents || 0) / 100).toFixed(2));
    }
  }
  for (const a of analyses) {
    const b = bucketMap.get(formatKey(new Date(a.createdAt)));
    if (b) b.analyses += 1;
  }
  for (const r of agentRuns) {
    const b = bucketMap.get(formatKey(new Date(r.createdAt)));
    if (b) b.agentRuns += 1;
  }
  for (const iv of interviews) {
    const b = bucketMap.get(formatKey(new Date(iv.createdAt)));
    if (b) b.interviews += 1;
  }
  for (const s of submissions) {
    const b = bucketMap.get(formatKey(new Date(s.createdAt)));
    if (b) b.submissions += 1;
  }

  const allInterviews = await InterviewSession.find({}).select('status overallScore').lean();
  const completedInterviews = allInterviews.filter((i) => i.status === 'completed');
  const avgInterviewScore =
    completedInterviews.length > 0
      ? Math.round(
          completedInterviews.reduce((sum, i) => sum + (i.overallScore ?? 75), 0) / completedInterviews.length
        )
      : 0;

  return {
    granularity,
    generatedAt: new Date().toISOString(),
    series: buckets,
    topTargetRoles: topRolesAgg.map((r: { _id?: string; count: number }) => ({
      role: r._id || 'Unspecified',
      count: r.count,
    })),
    planBreakdown: planAgg.map((p: { _id?: string; count: number }) => ({
      plan: p._id || 'free',
      count: p.count,
    })),
    trendingSkills,
    interviewSummary: {
      total: allInterviews.length,
      completed: completedInterviews.length,
      avgScore: avgInterviewScore,
    },
  };
}

export async function executeAutomationTask(key: AutomationTaskType) {
  await ensureDefaultAutomationTasks();
  const task = await AutomationTask.findOne({ key });
  if (!task) throw new Error(`Unknown automation task: ${key}`);

  let summary = '';
  try {
    if (key === 'job-feed-sync') {
      const result = await syncLiveJobMarket();
      summary = `Synced ${result.inserted} new postings (${result.total} total indexed across MarketJob).`;
    } else if (key === 'skill-demand-recalibration') {
      const jobs = await MarketJob.find({}).select('requiredSkills').lean();
      let signals = 0;
      for (const job of jobs) {
        for (const skill of job.requiredSkills || []) {
          await incrementSkillDemand(skill, 1);
          signals += 1;
        }
      }
      summary = `Recalibrated ${signals} skill demand signals across ${jobs.length} active MarketJob records.`;
    } else if (key === 'interview-rubric-audit') {
      const activeSessions = await InterviewSession.find({ status: 'active' }).limit(20);
      let finalized = 0;
      for (const session of activeSessions) {
        const candidateTurns = session.messages.filter((m) => m.role === 'candidate');
        if (candidateTurns.length >= 1) {
          const evalResult = await generateInterviewFollowUp({
            track: session.track,
            targetRole: session.targetRole,
            history: session.messages.map((m) => ({ role: m.role, content: m.content })),
            candidateAnswer: candidateTurns[candidateTurns.length - 1].content,
            finish: true,
          });
          session.status = 'completed';
          session.overallScore = evalResult.overallScore ?? 78;
          if (evalResult.rubric) session.rubric = evalResult.rubric;
          session.feedbackSummary = evalResult.reply;
          await session.save();
          finalized += 1;
        }
      }
      summary = `Audited ${activeSessions.length} active interviews; auto-finalized ${finalized} completed transcripts.`;
    } else if (key === 'stale-session-cleanup') {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const del = await RefreshToken.deleteMany({
        $or: [{ expiresAt: { $lt: new Date() } }, { revokedAt: { $ne: null, $lt: cutoff } }],
      });
      summary = `Purged ${del.deletedCount || 0} expired/revoked refresh tokens.`;
    } else if (key === 'email-job-digest') {
      const res = await dispatchSkillMatchedJobDigests();
      summary = `Sent skill-matched job digests to ${res.usersNotified} of ${res.totalEvaluated} opted-in users.`;
    }

    task.lastRunAt = new Date();
    task.lastStatus = 'success';
    task.lastSummary = summary;
    task.runCount += 1;
    await task.save();
    return task;
  } catch (err) {
    task.lastRunAt = new Date();
    task.lastStatus = 'error';
    task.lastSummary = err instanceof Error ? err.message : 'Execution error';
    await task.save();
    throw err;
  }
}
