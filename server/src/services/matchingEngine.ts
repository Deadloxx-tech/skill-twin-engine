import crypto from 'node:crypto';
import { IMissingSkill, IRoadmapItem } from '../models/Analysis.js';
import { MarketJob } from '../models/MarketJob.js';
import { RoleBenchmark } from '../models/RoleBenchmark.js';
import {
  extractSkillsFromText,
  getArenaDomainForSkill,
  normalizeSkillList,
} from './skillTaxonomy.js';

interface CourseResource {
  title: string;
  url: string;
  hours: number;
  projectPrompt: string;
}

const RESOURCE_MAP: Record<string, CourseResource> = {
  Python: {
    title: 'Python Engineering & Automation',
    url: 'https://docs.python.org/3/tutorial/',
    hours: 14,
    projectPrompt: 'Build a CLI log analyzer that parses structured JSON logs and outputs latency percentiles.',
  },
  SQL: {
    title: 'PostgreSQL & Relational Query Mastery',
    url: 'https://www.postgresql.org/docs/current/tutorial.html',
    hours: 12,
    projectPrompt: 'Design a normalized e-commerce schema and write window-function queries for cohort retention.',
  },
  PostgreSQL: {
    title: 'PostgreSQL Indexing & Query Optimization',
    url: 'https://www.postgresql.org/docs/current/indexes.html',
    hours: 12,
    projectPrompt: 'Profile slow queries with EXPLAIN ANALYZE and add composite B-tree indexes.',
  },
  React: {
    title: 'React Official Interactive Guide',
    url: 'https://react.dev/learn',
    hours: 16,
    projectPrompt: 'Build an accessible multi-filter dashboard with URL-synced query state and optimistic updates.',
  },
  TypeScript: {
    title: 'TypeScript Handbook & Type Gymnastics',
    url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
    hours: 10,
    projectPrompt: 'Convert a REST client to strictly typed Zod-validated schemas end-to-end.',
  },
  'Node.js': {
    title: 'Node.js & Event-Driven API Design',
    url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs',
    hours: 14,
    projectPrompt: 'Implement a rate-limited Express service with streaming file uploads and JWT rotation.',
  },
  Docker: {
    title: 'Docker Containers & Multi-Stage Builds',
    url: 'https://docs.docker.com/get-started/',
    hours: 10,
    projectPrompt: 'Containerize a MERN API + MongoDB + Redis stack using Docker Compose with healthchecks.',
  },
  Kubernetes: {
    title: 'Kubernetes Basics & Workload Scaling',
    url: 'https://kubernetes.io/docs/tutorials/kubernetes-basics/',
    hours: 16,
    projectPrompt: 'Deploy a stateless API with HorizontalPodAutoscaler and rolling update probes.',
  },
  Redis: {
    title: 'Redis Data Structures, Caching & Pub/Sub',
    url: 'https://redis.io/docs/latest/develop/',
    hours: 8,
    projectPrompt: 'Implement sliding-window rate limiting and a real-time leaderboard using Redis Sorted Sets.',
  },
  AWS: {
    title: 'AWS Cloud Practitioner & Core Compute',
    url: 'https://explore.skillbuilder.aws/',
    hours: 16,
    projectPrompt: 'Deploy a static SPA to S3 + CloudFront backed by an ECS service behind an ALB.',
  },
  'Machine Learning': {
    title: 'Machine Learning Foundations & Evaluation',
    url: 'https://developers.google.com/machine-learning/crash-course',
    hours: 20,
    projectPrompt: 'Train a baseline classifier with cross-validation and export precision-recall diagnostics.',
  },
  'System Design': {
    title: 'System Design Primer & Distributed Patterns',
    url: 'https://github.com/donnemartin/system-design-primer',
    hours: 18,
    projectPrompt: 'Architect a 50k-user real-time notification service covering sharding, caching, and backpressure.',
  },
  'Data Structures': {
    title: 'Core Data Structures & Traversal Patterns',
    url: 'https://visualgo.net/en',
    hours: 16,
    projectPrompt: 'Solve 15 timed problems across trees, graphs, heaps, and hash maps in the Practice Arena.',
  },
  Algorithms: {
    title: 'Algorithmic Complexity & Dynamic Programming',
    url: 'https://cp-algorithms.com/',
    hours: 18,
    projectPrompt: 'Complete 15 medium algorithmic challenges with documented Big-O complexity.',
  },
};

export interface AnalysisInput {
  targetRole: string;
  mode: 'role' | 'jd';
  jobDescription?: string;
  resumeSkills: string[];
  manualSkills: string[];
  githubSkills: string[];
  arenaSolvedSkills: string[];
  weeklyHours: number;
  cgpa: number;
}

export interface ComputedAnalysis {
  targetRole: string;
  mode: 'role' | 'jd';
  matchScore: number;
  breakdown: {
    coreScore: number;
    ecosystemScore: number;
    verifiedRatio: number;
  };
  evaluatedSkills: string[];
  matchedSkills: string[];
  verifiedSkills: string[];
  framingGaps: string[];
  missingSkills: IMissingSkill[];
  roadmap: IRoadmapItem[];
}

function getLearningIntensity(weeklyHours: number, cgpa: number): string {
  if (weeklyHours >= 15 || cgpa >= 8.5) return 'Accelerated Track';
  if (weeklyHours >= 8 || cgpa >= 7.0) return 'Balanced Track';
  return 'Foundation Track';
}

export async function runSkillGapAnalysis(input: AnalysisInput): Promise<ComputedAnalysis> {
  const claimedSet = new Set(normalizeSkillList([...input.resumeSkills, ...input.manualSkills]));
  const verifiedSet = new Set(normalizeSkillList([...input.githubSkills, ...input.arenaSolvedSkills]));
  const allUserSet = new Set([...claimedSet, ...verifiedSet]);

  // Framing gaps: skills user has proven in GitHub or Arena, but omitted from resume/manual list
  const framingGaps = Array.from(verifiedSet)
    .filter((skill) => !claimedSet.has(skill))
    .sort();

  // Gather market target skill weights
  const skillWeights = new Map<string, number>();

  if (input.mode === 'jd' && input.jobDescription) {
    const jdSkills = extractSkillsFromText(input.jobDescription);
    for (const s of jdSkills) {
      skillWeights.set(s, (skillWeights.get(s) ?? 0) + 3);
    }
  } else {
    // Search matching role benchmarks in MongoDB
    const escaped = input.targetRole.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const benchmarks = await RoleBenchmark.find({
      title: { $regex: escaped, $options: 'i' },
    })
      .limit(12)
      .lean();

    for (const b of benchmarks) {
      for (const s of b.normalizedSkills) {
        skillWeights.set(s, (skillWeights.get(s) ?? 0) + 1);
      }
    }

    // Also include live MarketJob postings matching this role
    const liveJobs = await MarketJob.find({
      $or: [
        { title: { $regex: escaped, $options: 'i' } },
        { roleSlug: input.targetRole.toLowerCase().replace(/[^a-z0-9]+/g, '-') },
      ],
    })
      .limit(20)
      .lean();

    for (const job of liveJobs) {
      for (const s of job.requiredSkills) {
        skillWeights.set(s, (skillWeights.get(s) ?? 0) + 2);
      }
    }

    // Fallback role skill profile if role title is novel
    if (skillWeights.size === 0) {
      const roleLower = input.targetRole.toLowerCase();
      const defaults = roleLower.includes('data') || roleLower.includes('ai') || roleLower.includes('ml')
        ? ['Python', 'SQL', 'Machine Learning', 'Pandas', 'NumPy', 'Scikit-learn', 'Git', 'Docker']
        : roleLower.includes('front') || roleLower.includes('ui')
          ? ['JavaScript', 'TypeScript', 'React', 'HTML5', 'CSS3', 'Tailwind CSS', 'Git', 'REST APIs']
          : ['JavaScript', 'TypeScript', 'Python', 'SQL', 'Node.js', 'React', 'Docker', 'Git', 'REST APIs', 'System Design'];
      defaults.forEach((s, idx) => skillWeights.set(s, defaults.length - idx));
    }
  }

  // Keep top 14 highest-signal skills for clean comparison
  const sortedRequirements = [...skillWeights.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14);

  const totalWeight = sortedRequirements.reduce((acc, [, w]) => acc + w, 0) || 1;
  let matchedWeight = 0;
  let verifiedMatchedCount = 0;

  const matchedSkills: string[] = [];
  const missingSkills: IMissingSkill[] = [];

  sortedRequirements.forEach(([skill, weight], idx) => {
    if (allUserSet.has(skill)) {
      matchedSkills.push(skill);
      matchedWeight += weight;
      if (verifiedSet.has(skill)) verifiedMatchedCount += 1;
    } else {
      const priority: 'high' | 'medium' | 'low' =
        idx < 4 ? 'high' : idx < 9 ? 'medium' : 'low';
      missingSkills.push({
        skill,
        priority,
        demandCount: weight,
        arenaDomain: getArenaDomainForSkill(skill) || '',
      });
    }
  });

  const coreScore = Math.round((matchedWeight / totalWeight) * 100);
  const ecosystemScore = Math.min(100, Math.round((matchedSkills.length / Math.max(1, sortedRequirements.length)) * 100));
  const verifiedRatio = matchedSkills.length > 0 ? Math.round((verifiedMatchedCount / matchedSkills.length) * 100) : 0;
  const matchScore = Math.min(100, Math.max(8, Math.round(coreScore * 0.7 + ecosystemScore * 0.2 + verifiedRatio * 0.1)));

  const intensity = getLearningIntensity(input.weeklyHours, input.cgpa);
  const roadmap: IRoadmapItem[] = missingSkills.slice(0, 10).map((gap, index) => {
    const resource = RESOURCE_MAP[gap.skill] ?? {
      title: `${gap.skill} Core Concepts & Applied Practice`,
      url: `https://roadmap.sh`,
      hours: gap.priority === 'high' ? 12 : 8,
      projectPrompt: `Complete a scoped portfolio task demonstrating ${gap.skill} in production code.`,
    };
    return {
      id: crypto.randomUUID(),
      skill: gap.skill,
      phase: index < 3 ? 1 : index < 6 ? 2 : 3,
      estimatedHours: resource.hours,
      intensity,
      courseTitle: resource.title,
      courseUrl: resource.url,
      projectPrompt: resource.projectPrompt,
      arenaDomain: gap.arenaDomain || '',
      completed: false,
    };
  });

  return {
    targetRole: input.targetRole,
    mode: input.mode,
    matchScore,
    breakdown: {
      coreScore,
      ecosystemScore,
      verifiedRatio,
    },
    evaluatedSkills: Array.from(allUserSet).sort(),
    matchedSkills: matchedSkills.sort(),
    verifiedSkills: Array.from(verifiedSet).sort(),
    framingGaps,
    missingSkills,
    roadmap,
  };
}
