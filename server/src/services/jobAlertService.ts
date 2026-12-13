import { Analysis } from '../models/Analysis.js';
import { IMarketJob, MarketJob } from '../models/MarketJob.js';
import { Resume } from '../models/Resume.js';
import { IUser, User } from '../models/User.js';
import {
  renderJobsDigestHtml,
  renderSystemUpdateHtml,
  sendPlatformEmail,
} from './emailService.js';
import { normalizeSkillList } from './skillTaxonomy.js';

export interface MatchedJobRecommendation {
  title: string;
  company: string;
  location: string;
  salaryRange: string;
  url: string;
  matchedSkills: string[];
  matchPct: number;
}

export async function getUserEffectiveSkills(user: IUser): Promise<string[]> {
  const [resumes, latestAnalysis] = await Promise.all([
    Resume.find({ userId: user._id }).select('extractedSkills').limit(3).lean(),
    Analysis.findOne({ userId: user._id }).sort({ createdAt: -1 }).select('matchedSkills verifiedSkills').lean(),
  ]);

  const combined = [
    ...(user.profile.manualSkills || []),
    ...resumes.flatMap((r) => r.extractedSkills || []),
    ...(latestAnalysis?.matchedSkills || []),
    ...(latestAnalysis?.verifiedSkills || []),
  ];

  const normalized = normalizeSkillList(combined);
  if (normalized.length > 0) return normalized;

  // Fallback to role keywords if user hasn't added skills yet
  return (user.profile.targetRole || 'Software Engineer')
    .split(/[\s,/&]+/)
    .filter((w) => w.length > 1);
}

export function scoreJobsForUser(
  userSkills: string[],
  targetRole: string,
  jobs: IMarketJob[]
): MatchedJobRecommendation[] {
  const skillSet = new Set(userSkills.map((s) => s.toLowerCase()));
  const roleWords = targetRole
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scored = jobs
    .map((job) => {
      const reqSkills = job.requiredSkills || [];
      const matchedSkills = reqSkills.filter((rs) => {
        const lower = rs.toLowerCase();
        if (skillSet.has(lower)) return true;
        return Array.from(skillSet).some((us) => us.includes(lower) || lower.includes(us));
      });

      const titleLower = job.title.toLowerCase();
      const roleHit = roleWords.some((rw) => titleLower.includes(rw));
      const basePct = reqSkills.length > 0 ? Math.round((matchedSkills.length / reqSkills.length) * 100) : 0;
      const matchPct = Math.min(99, basePct + (roleHit ? 15 : 0));

      return {
        title: job.title,
        company: job.company,
        location: job.location || 'Remote',
        salaryRange: job.salaryRange || 'Market Standard',
        url: job.url,
        matchedSkills: matchedSkills.length > 0 ? matchedSkills : reqSkills.slice(0, 3),
        matchPct,
        scoreRank: matchedSkills.length * 10 + (roleHit ? 5 : 0),
      };
    })
    .filter((item) => item.scoreRank > 0)
    .sort((a, b) => b.matchPct - a.matchPct || b.scoreRank - a.scoreRank);

  return scored.slice(0, 5).map(({ scoreRank: _ignore, ...rest }) => rest);
}

export async function sendSkillMatchedJobsToUser(
  user: IUser,
  candidateJobs?: IMarketJob[]
): Promise<{ sent: boolean; matchedCount: number; status: string }> {
  const jobs =
    candidateJobs && candidateJobs.length > 0
      ? candidateJobs
      : ((await MarketJob.find({}).sort({ postedAt: -1 }).limit(30).lean()) as unknown as IMarketJob[]);

  if (jobs.length === 0) {
    return { sent: false, matchedCount: 0, status: 'no_jobs' };
  }

  const userSkills = await getUserEffectiveSkills(user);
  const targetRole = user.profile.targetRole || 'Software Engineer';
  let matches = scoreJobsForUser(userSkills, targetRole, jobs);

  if (matches.length === 0) {
    // Still include top 3 latest jobs if skill tags are sparse
    matches = jobs.slice(0, 3).map((j) => ({
      title: j.title,
      company: j.company,
      location: j.location || 'Remote',
      salaryRange: j.salaryRange || 'Market Standard',
      url: j.url,
      matchedSkills: (j.requiredSkills || []).slice(0, 3),
      matchPct: 55,
    }));
  }

  const mail = renderJobsDigestHtml({
    userName: user.profile.fullName || user.username,
    targetRole,
    matchedJobs: matches,
  });

  const delivery = await sendPlatformEmail({
    userId: user._id.toString(),
    toEmail: user.email,
    category: 'job_alert',
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  });

  return {
    sent: delivery.status !== 'failed',
    matchedCount: matches.length,
    status: delivery.status,
  };
}

export async function dispatchSkillMatchedJobDigests(options?: {
  onlyInstant?: boolean;
  jobs?: IMarketJob[];
}): Promise<{ usersNotified: number; totalEvaluated: number }> {
  const query: Record<string, unknown> = {
    isActive: true,
    'emailPreferences.jobAlerts': { $ne: false },
  };
  if (options?.onlyInstant) {
    query['emailPreferences.digestFrequency'] = 'instant';
  }

  const users = await User.find(query).limit(100);
  const candidateJobs =
    options?.jobs && options.jobs.length > 0
      ? options.jobs
      : ((await MarketJob.find({}).sort({ postedAt: -1 }).limit(35).lean()) as unknown as IMarketJob[]);

  let usersNotified = 0;
  for (const user of users) {
    const res = await sendSkillMatchedJobsToUser(user, candidateJobs);
    if (res.sent && res.matchedCount > 0) usersNotified += 1;
  }

  return { usersNotified, totalEvaluated: users.length };
}

export async function broadcastSystemUpdateEmail(params: {
  headline: string;
  message: string;
  audience: 'all_opted_in' | 'pro_and_team';
  ctaUrl?: string;
}): Promise<{ recipients: number; sentCount: number }> {
  const query: Record<string, unknown> = {
    isActive: true,
    'emailPreferences.systemUpdates': { $ne: false },
  };
  if (params.audience === 'pro_and_team') {
    query.plan = { $in: ['pro', 'team'] };
  }

  const users = await User.find(query).select('_id email username profile.fullName').limit(200).lean();
  let sentCount = 0;

  for (const u of users) {
    const mail = renderSystemUpdateHtml({
      userName: u.profile?.fullName || u.username,
      headline: params.headline,
      message: params.message,
      ctaUrl: params.ctaUrl,
    });
    const res = await sendPlatformEmail({
      userId: u._id.toString(),
      toEmail: u.email,
      category: 'system_update',
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });
    if (res.status !== 'failed') sentCount += 1;
  }

  return { recipients: users.length, sentCount };
}
