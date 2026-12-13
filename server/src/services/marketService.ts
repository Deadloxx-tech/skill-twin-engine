import { Server as SocketServer } from 'socket.io';
import { getTopDemandSkills, incrementSkillDemand } from '../config/redis.js';
import { MarketJob } from '../models/MarketJob.js';
import { extractSkillsFromText, normalizeSkillList } from './skillTaxonomy.js';
import { dispatchSkillMatchedJobDigests } from './jobAlertService.js';

let ioInstance: SocketServer | null = null;
let pollTimer: NodeJS.Timeout | null = null;

export function attachMarketSocket(io: SocketServer): void {
  ioInstance = io;
}

function toRoleSlug(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes('data scientist') || lower.includes('machine learning') || lower.includes('ai')) return 'ai-ml-engineer';
  if (lower.includes('frontend') || lower.includes('react') || lower.includes('ui')) return 'frontend-engineer';
  if (lower.includes('backend') || lower.includes('node') || lower.includes('python') || lower.includes('java')) return 'backend-engineer';
  if (lower.includes('devops') || lower.includes('cloud') || lower.includes('sre')) return 'devops-engineer';
  if (lower.includes('data analyst') || lower.includes('analytics') || lower.includes('sql')) return 'data-analyst';
  return 'software-engineer';
}

interface ExternalJobPayload {
  externalId: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  platform: string;
  url: string;
  salaryRange: string;
  descriptionSnippet: string;
  requiredSkills: string[];
  postedAt: Date;
}

async function fetchFromRemotive(): Promise<ExternalJobPayload[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch('https://remotive.com/api/remote-jobs?category=software-dev&limit=20', {
      signal: controller.signal,
      headers: { 'User-Agent': 'Skill-Twin-2.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      jobs?: Array<{
        id: number;
        title: string;
        company_name: string;
        candidate_required_location?: string;
        url: string;
        salary?: string;
        description?: string;
        tags?: string[];
        publication_date?: string;
      }>;
    };
    return (data.jobs || []).map((j) => {
      const plainDesc = (j.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const extracted = extractSkillsFromText(`${j.title} ${(j.tags || []).join(' ')} ${plainDesc}`);
      return {
        externalId: `remotive:${j.id}`,
        title: j.title,
        company: j.company_name,
        location: j.candidate_required_location || 'Remote',
        remote: true,
        platform: 'Remotive',
        url: j.url,
        salaryRange: j.salary || 'Competitive',
        descriptionSnippet: plainDesc.slice(0, 260),
        requiredSkills: extracted.length ? extracted : normalizeSkillList(j.tags || []).slice(0, 6),
        postedAt: j.publication_date ? new Date(j.publication_date) : new Date(),
      };
    });
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchFromTheMuse(): Promise<ExternalJobPayload[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch('https://www.themuse.com/api/public/jobs?category=Software%20Engineering&page=1', {
      signal: controller.signal,
      headers: { 'User-Agent': 'Skill-Twin-2.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id: number;
        name: string;
        company?: { name?: string };
        locations?: Array<{ name?: string }>;
        refs?: { landing_page?: string };
        contents?: string;
        publication_date?: string;
      }>;
    };
    return (data.results || []).slice(0, 15).map((j) => {
      const plainDesc = (j.contents || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const extracted = extractSkillsFromText(`${j.name} ${plainDesc}`);
      const loc = j.locations?.[0]?.name || 'Flexible';
      return {
        externalId: `themuse:${j.id}`,
        title: j.name,
        company: j.company?.name || 'Tech Employer',
        location: loc,
        remote: loc.toLowerCase().includes('remote'),
        platform: 'The Muse',
        url: j.refs?.landing_page || 'https://www.themuse.com/jobs',
        salaryRange: 'Market Standard',
        descriptionSnippet: plainDesc.slice(0, 260),
        requiredSkills: extracted.length ? extracted : ['JavaScript', 'SQL', 'Git'],
        postedAt: j.publication_date ? new Date(j.publication_date) : new Date(),
      };
    });
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchFromArbeitnow(): Promise<ExternalJobPayload[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api', {
      signal: controller.signal,
      headers: { 'User-Agent': 'Skill-Twin-2.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: Array<{
        slug: string;
        company_name: string;
        title: string;
        description?: string;
        remote?: boolean;
        url: string;
        tags?: string[];
        location?: string;
        created_at?: number;
      }>;
    };
    return (data.data || []).slice(0, 15).map((j) => {
      const plainDesc = (j.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const extracted = extractSkillsFromText(`${j.title} ${(j.tags || []).join(' ')} ${plainDesc}`);
      return {
        externalId: `arbeitnow:${j.slug}`,
        title: j.title,
        company: j.company_name,
        location: j.location || (j.remote ? 'Remote' : 'Europe'),
        remote: Boolean(j.remote),
        platform: 'Arbeitnow',
        url: j.url,
        salaryRange: 'Market Standard',
        descriptionSnippet: plainDesc.slice(0, 260),
        requiredSkills: extracted.length ? extracted : normalizeSkillList(j.tags || []).slice(0, 6),
        postedAt: j.created_at ? new Date(j.created_at * 1000) : new Date(),
      };
    });
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchFromJobicy(): Promise<ExternalJobPayload[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch('https://jobicy.com/api/v2/remote-jobs?count=15&industry=engineering', {
      signal: controller.signal,
      headers: { 'User-Agent': 'Skill-Twin-2.0' },
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      jobs?: Array<{
        id: number;
        url: string;
        jobTitle: string;
        companyName: string;
        jobGeo?: string;
        jobExcerpt?: string;
        jobDescription?: string;
        pubDate?: string;
      }>;
    };
    return (data.jobs || []).map((j) => {
      const plainDesc = (j.jobDescription || j.jobExcerpt || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const extracted = extractSkillsFromText(`${j.jobTitle} ${plainDesc}`);
      return {
        externalId: `jobicy:${j.id}`,
        title: j.jobTitle,
        company: j.companyName,
        location: j.jobGeo || 'Remote',
        remote: true,
        platform: 'Jobicy',
        url: j.url,
        salaryRange: 'Competitive',
        descriptionSnippet: plainDesc.slice(0, 260),
        requiredSkills: extracted.length ? extracted : ['Python', 'JavaScript', 'SQL'],
        postedAt: j.pubDate ? new Date(j.pubDate) : new Date(),
      };
    });
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function syncLiveJobMarket(): Promise<{ inserted: number; total: number }> {
  const [remotiveJobs, museJobs, arbeitnowJobs, jobicyJobs] = await Promise.all([
    fetchFromRemotive(),
    fetchFromTheMuse(),
    fetchFromArbeitnow(),
    fetchFromJobicy(),
  ]);
  const incoming = [...remotiveJobs, ...museJobs, ...arbeitnowJobs, ...jobicyJobs];
  let inserted = 0;

  for (const job of incoming) {
    const roleSlug = toRoleSlug(job.title);
    const existing = await MarketJob.findOne({ externalId: job.externalId }).select('_id').lean();
    if (!existing) {
      await MarketJob.create({
        ...job,
        roleSlug,
      });
      inserted += 1;
      for (const skill of job.requiredSkills) {
        await incrementSkillDemand(skill, 1);
      }
    }
  }

  if (inserted > 0) {
    void dispatchSkillMatchedJobDigests({ onlyInstant: true }).catch(() => {});
  }

  // Ensure Redis/in-memory demand index stays warm from MongoDB even if external feeds returned 0 new items
  const topDemand = await getTopDemandSkills(12);
  if (topDemand.length === 0) {
    const recent = await MarketJob.find().sort({ postedAt: -1 }).limit(60).lean();
    for (const j of recent) {
      for (const s of j.requiredSkills) {
        await incrementSkillDemand(s, 1);
      }
    }
  }

  const latestJobs = await MarketJob.find().sort({ postedAt: -1 }).limit(12).lean();
  const trendingSkills = await getTopDemandSkills(12);

  if (ioInstance) {
    ioInstance.to('market:global').emit('market:pulse', {
      updatedAt: new Date().toISOString(),
      newJobsCount: inserted,
      trendingSkills,
      latestJobs,
    });
  }

  const total = await MarketJob.countDocuments();
  return { inserted, total };
}

export function startMarketSyncScheduler(): void {
  if (pollTimer) return;
  // Sync right after boot and then every 10 minutes
  setTimeout(() => {
    syncLiveJobMarket().catch((err) => console.warn('Initial market sync skipped:', (err as Error).message));
  }, 4000);

  pollTimer = setInterval(() => {
    syncLiveJobMarket().catch((err) => console.warn('Scheduled market sync error:', (err as Error).message));
  }, 10 * 60 * 1000);
}

export function stopMarketSyncScheduler(): void {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}
