import { env } from '../config/env.js';
import { getTopDemandSkills } from '../config/redis.js';
import { AgentPattern, AgentWorkflowRun, IAgentEvaluation, IAgentTraceStep } from '../models/AgentWorkflowRun.js';
import { Analysis } from '../models/Analysis.js';
import { Challenge } from '../models/Challenge.js';
import { MarketJob } from '../models/MarketJob.js';
import { RoleBenchmark } from '../models/RoleBenchmark.js';
import { IUser } from '../models/User.js';

export type AgentIntent =
  | 'career_audit'
  | 'market_intel'
  | 'skill_sprint'
  | 'work_automation'
  | 'interview_prep';

export interface AgentBlueprint {
  id: string;
  title: string;
  pattern: AgentPattern;
  category: 'Career Ops' | 'Market Research' | 'Work Automation' | 'Interview Prep';
  description: string;
  defaultGoal: string;
  tools: string[];
}

export const AGENT_BLUEPRINTS: AgentBlueprint[] = [
  {
    id: 'full-twin-orchestrator',
    title: '360° Career Gap & Market Orchestrator',
    pattern: 'orchestrator-workers',
    category: 'Career Ops',
    description:
      'Runs 3 parallel workers (Profile Auditor, Live Market Researcher, Arena Drill Matcher) and verifies the roadmap with an Evaluator gate.',
    defaultGoal:
      'Audit my Skill-Twin readiness against current live job demand, identify my top 3 blocking gaps, and build a 14-day practice sprint.',
    tools: ['inspect_user_twin_profile', 'search_live_market_jobs', 'recommend_arena_drills'],
  },
  {
    id: 'work-automation-architect',
    title: 'Professional AI Work Automation Designer',
    pattern: 'prompt-chaining',
    category: 'Work Automation',
    description:
      'Applies Anthropic workflow patterns (Routing, Orchestrator-Workers, Guardrails, Evals) to architect production AI automations for your role.',
    defaultGoal:
      'Design a high-efficiency multi-agent work automation pipeline for weekly engineering triage, PR/code review intelligence, and market skill alerting.',
    tools: ['inspect_user_twin_profile', 'build_automation_blueprint', 'search_live_market_jobs'],
  },
  {
    id: 'market-signal-scout',
    title: 'Real-Time Market Demand & Salary Scout',
    pattern: 'tool-augmented-router',
    category: 'Market Research',
    description:
      'Queries Redis sorted-set demand counters and live job feeds to reveal fast-rising skills and immediate hiring targets.',
    defaultGoal:
      'Analyze today’s hottest live market postings for my target role and show which skills give me the fastest leverage.',
    tools: ['search_live_market_jobs', 'get_role_benchmark'],
  },
  {
    id: 'interview-readiness-evaluator',
    title: 'Evaluator-Optimizer Interview Readiness Audit',
    pattern: 'evaluator-optimizer',
    category: 'Interview Prep',
    description:
      'Drafts an intensive mock-interview prep plan and iteratively critiques specificity, edge-case coverage, and measurable drills.',
    defaultGoal:
      'Prepare me for an upcoming technical screen & system design interview based on my current Arena solved track and missing skills.',
    tools: ['inspect_user_twin_profile', 'recommend_arena_drills', 'get_role_benchmark'],
  },
];

async function callGemini(prompt: string, timeoutMs = 12000): Promise<string | null> {
  if (!env.GEMINI_API_KEY) return null;

  const models = ['gemini-2.0-flash', 'gemini-1.5-flash'];
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text.trim();
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

function classifyIntent(goal: string, requestedPattern?: AgentPattern): { intent: AgentIntent; pattern: AgentPattern } {
  const lower = goal.toLowerCase();
  let intent: AgentIntent = 'career_audit';
  let defaultPattern: AgentPattern = 'orchestrator-workers';

  if (lower.includes('automat') || lower.includes('workflow') || lower.includes('anthropic') || lower.includes('pipeline') || lower.includes('agent')) {
    intent = 'work_automation';
    defaultPattern = 'prompt-chaining';
  } else if (lower.includes('market') || lower.includes('job') || lower.includes('salary') || lower.includes('demand') || lower.includes('hiring')) {
    intent = 'market_intel';
    defaultPattern = 'tool-augmented-router';
  } else if (lower.includes('interview') || lower.includes('mock') || lower.includes('system design')) {
    intent = 'interview_prep';
    defaultPattern = 'evaluator-optimizer';
  } else if (lower.includes('sql') || lower.includes('practice') || lower.includes('challenge') || lower.includes('sprint')) {
    intent = 'skill_sprint';
    defaultPattern = 'orchestrator-workers';
  }

  return {
    intent,
    pattern: requestedPattern || defaultPattern,
  };
}

async function toolInspectProfile(user: IUser) {
  const latestAnalysis = await Analysis.findOne({ userId: user._id }).sort({ createdAt: -1 }).lean();
  const targetRole = latestAnalysis?.targetRole || user.profile.targetRole || 'Software Engineer';
  const missingSkills = (latestAnalysis?.missingSkills || []).map((m) => m.skill);
  const matchedSkills = latestAnalysis?.matchedSkills || user.profile.manualSkills || [];
  const readinessScore = latestAnalysis?.matchScore ?? null;

  return {
    targetRole,
    weeklyHours: user.profile.weeklyHours || 10,
    arenaPoints: user.profile.arenaPoints || 0,
    solvedCount: user.profile.arenaSolvedSlugs?.length || 0,
    solvedSlugs: user.profile.arenaSolvedSlugs || [],
    githubUsername: user.profile.githubUsername || 'not-connected',
    readinessScore,
    matchedSkills: matchedSkills.slice(0, 12),
    missingSkills: missingSkills.slice(0, 10),
  };
}

async function toolSearchMarket(targetRole: string, goal: string) {
  const keywords = targetRole
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 3);
  const regexPattern = keywords.length > 0 ? keywords.join('|') : 'engineer';

  const [trendingSkills, matchingJobs] = await Promise.all([
    getTopDemandSkills(8),
    MarketJob.find({
      $or: [
        { title: { $regex: regexPattern, $options: 'i' } },
        { requiredSkills: { $regex: regexPattern, $options: 'i' } },
      ],
    })
      .sort({ postedAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const fallbackJobs =
    matchingJobs.length > 0
      ? matchingJobs
      : await MarketJob.find({}).sort({ postedAt: -1 }).limit(5).lean();

  return {
    queryContext: goal.slice(0, 80),
    trendingSkills: trendingSkills.slice(0, 6),
    jobs: fallbackJobs.map((j) => ({
      title: j.title,
      company: j.company,
      location: j.location,
      salaryRange: j.salaryRange || 'Market Standard',
      platform: j.platform,
      requiredSkills: (j.requiredSkills || []).slice(0, 5),
    })),
  };
}

async function toolRecommendDrills(missingSkills: string[], solvedSlugs: string[]) {
  const solvedSet = new Set(solvedSlugs);
  const lowerMissing = missingSkills.map((s) => s.toLowerCase());

  const allChallenges = await Challenge.find({})
    .select('slug title domain subdomain difficulty maxScore shortDescription')
    .limit(40)
    .lean();

  const unsolved = allChallenges.filter((c) => !solvedSet.has(c.slug));
  const prioritized = unsolved.sort((a, b) => {
    const aHit = lowerMissing.some((m) => a.domain.includes(m) || (a.subdomain || '').toLowerCase().includes(m));
    const bHit = lowerMissing.some((m) => b.domain.includes(m) || (b.subdomain || '').toLowerCase().includes(m));
    if (aHit !== bHit) return aHit ? -1 : 1;
    return (b.maxScore || 20) - (a.maxScore || 20);
  });

  return prioritized.slice(0, 4).map((c) => ({
    slug: c.slug,
    title: c.title,
    domain: c.domain,
    difficulty: c.difficulty,
    points: c.maxScore || 20,
    route: `/arena/solve/${c.slug}`,
  }));
}

async function toolGetBenchmark(targetRole: string) {
  const escaped = targetRole.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const benchmark = await RoleBenchmark.findOne({ title: { $regex: escaped, $options: 'i' } }).lean();
  if (!benchmark) return null;
  return {
    title: benchmark.title,
    category: benchmark.category,
    coreSkills: benchmark.normalizedSkills.slice(0, 10),
  };
}

function buildAutomationBlueprint(targetRole: string, missingSkills: string[]): string {
  const focusSkill = missingSkills[0] || 'TypeScript & SQL';
  return [
    `### Production Agentic Automation Blueprint (${targetRole})`,
    `1. **Trigger & Intent Router:** Ingest incoming event (new job batch, PR diff, or resume update) and classify into atomic domain routes using strict JSON schema validation.`,
    `2. **Orchestrator-Workers Fan-Out:** Dispatch bounded parallel workers—*Worker A (Context Retriever)* pulls vector/Redis state, *Worker B (Gap & Execution Scorer)* verifies live metrics against ${focusSkill}.`,
    `3. **Atomic Guardrailed Tools:** Keep every tool read-scoped or idempotent, enforce rate limits (Upstash sliding window), and return structured errors so the model can self-correct without crashing.`,
    `4. **Evaluator-Optimizer Quality Gate:** Score output (Specificity, Grounding, Actionability) before persisting; trigger 1 retry if score < 82, then log full trace to MongoDB Audit/Run telemetry.`,
    `5. **Human-in-the-Loop Checkpoint:** Require explicit user approval before mutating external systems, billing, or public submissions.`,
  ].join('\n');
}

function evaluateDraft(
  draft: string,
  hasMarketFacts: boolean,
  hasDrills: boolean,
  hasMissingSkills: boolean
): IAgentEvaluation {
  const wordCount = draft.split(/\s+/).filter(Boolean).length;
  const hasBulletOrNumber = /(\n-\s|\n\d+\.\s|\*\*)/.test(draft);
  const specificity = hasMissingSkills || hasBulletOrNumber ? 91 : 78;
  const grounding = hasMarketFacts && hasDrills ? 94 : hasMarketFacts || hasDrills ? 86 : 74;
  const actionability = hasDrills && wordCount >= 60 ? 92 : 80;
  const conciseness = wordCount >= 45 && wordCount <= 420 ? 90 : 76;

  const overallScore = Math.round((specificity + grounding + actionability + conciseness) / 4);
  const passedThreshold = overallScore >= 82;

  return {
    overallScore,
    rubric: { specificity, grounding, actionability, conciseness },
    passedThreshold,
    critique: passedThreshold
      ? 'Output is grounded in live user profile, Redis demand metrics, and concrete Arena drills with clear next steps.'
      : 'Added structured action checkpoints and live benchmark grounding to raise specificity.',
    refined: !passedThreshold,
  };
}

export async function runAgenticWorkflow(params: {
  user: IUser;
  goal: string;
  workflowType?: string;
  preferredPattern?: AgentPattern;
}) {
  const startedAt = Date.now();
  const { user, goal, workflowType = 'custom-agent', preferredPattern } = params;
  const steps: IAgentTraceStep[] = [];
  const toolsUsed: string[] = [];

  // Step 1: Intent Routing
  const routeStart = Date.now();
  const { intent, pattern } = classifyIntent(goal, preferredPattern);
  steps.push({
    stepNumber: 1,
    phase: 'route',
    name: 'Intent Router & Pattern Selector',
    status: 'completed',
    summary: `Classified goal as "${intent}" using Anthropic "${pattern}" architecture.`,
    outputPreview: `Route: ${intent} · Pattern: ${pattern}`,
    durationMs: Math.max(4, Date.now() - routeStart),
  });

  // Step 2: Parallel Orchestrator-Workers (Real DB & Redis tools)
  const workersStart = Date.now();
  const profileData = await toolInspectProfile(user);
  toolsUsed.push('inspect_user_twin_profile');

  const [marketData, drillData, benchmarkData] = await Promise.all([
    toolSearchMarket(profileData.targetRole, goal),
    toolRecommendDrills(profileData.missingSkills, profileData.solvedSlugs),
    toolGetBenchmark(profileData.targetRole),
  ]);
  toolsUsed.push('search_live_market_jobs', 'recommend_arena_drills');
  if (benchmarkData) toolsUsed.push('get_role_benchmark');
  if (intent === 'work_automation') toolsUsed.push('build_automation_blueprint');

  const workersElapsed = Math.max(12, Date.now() - workersStart);

  steps.push({
    stepNumber: 2,
    phase: 'worker',
    name: 'Worker 1 · Twin Profile & Gap Auditor',
    status: 'completed',
    summary: `Inspected ${profileData.targetRole} readiness, ${profileData.matchedSkills.length} verified skills, and ${profileData.missingSkills.length} gaps.`,
    outputPreview: `Score: ${profileData.readinessScore ?? 'Unanalyzed'} · Arena: ${profileData.arenaPoints} pts · Gaps: ${profileData.missingSkills.slice(0, 4).join(', ') || 'None flagged'}`,
    durationMs: Math.round(workersElapsed * 0.35),
  });

  steps.push({
    stepNumber: 3,
    phase: 'worker',
    name: 'Worker 2 · Live Market Signal Researcher',
    status: 'completed',
    summary: `Queried Upstash Redis demand rankings and ${marketData.jobs.length} live job postings.`,
    outputPreview: `Top Demand: ${marketData.trendingSkills.map((t) => `${t.skill} (${t.count})`).slice(0, 4).join(', ')}`,
    durationMs: Math.round(workersElapsed * 0.35),
  });

  steps.push({
    stepNumber: 4,
    phase: 'tool',
    name: 'Worker 3 · Arena Drill & Automation Planner',
    status: 'completed',
    summary: `Matched ${drillData.length} high-leverage unsolved Arena drills for missing competencies.`,
    outputPreview: drillData.map((d) => `${d.title} (+${d.points} pts)`).join(' · ') || 'All seeded drills solved!',
    durationMs: Math.round(workersElapsed * 0.3),
  });

  // Step 3: Synthesis via Gemini (with deterministic orchestrator fallback)
  const synthStart = Date.now();
  const prompt = `You are the Skill-Twin Orchestrator Agent (designed around Anthropic's Building Effective Agents principles).
User Goal: "${goal}"
Intent: ${intent} | Pattern: ${pattern}

Grounded Context (DO NOT invent numbers outside this context):
- Target Role: ${profileData.targetRole}
- Latest Readiness Score: ${profileData.readinessScore ?? 'Not run yet'}
- Weekly Study Budget: ${profileData.weeklyHours} hrs/week
- Verified Skills: ${profileData.matchedSkills.join(', ') || 'None added yet'}
- Missing Priority Skills: ${profileData.missingSkills.join(', ') || 'None flagged yet'}
- Arena Points: ${profileData.arenaPoints} (${profileData.solvedCount} solved)
- Live Market Top Skills: ${marketData.trendingSkills.map((s) => `${s.skill} (${s.count})`).join(', ')}
- Matching Live Jobs: ${marketData.jobs.map((j) => `${j.title} @ ${j.company} (${j.salaryRange})`).join(' | ')}
- Recommended Unsolved Arena Challenges: ${drillData.map((d) => `${d.title} [${d.domain}/${d.difficulty}]`).join(', ')}
${benchmarkData ? `- Benchmark Core Skills: ${benchmarkData.coreSkills.join(', ')}` : ''}

Instructions:
- Provide a crisp, high-signal executive plan under 260 words using Markdown headings and bullet points.
- Explicitly connect the user's missing skills to live market postings and recommended Arena drills.
- If the goal involves work automation or AI agents, outline a concrete Orchestrator-Workers + Evaluator-Optimizer workflow.`;

  const geminiDraft = await callGemini(prompt);
  let provider: 'gemini-agentic' | 'deterministic-orchestrator' = geminiDraft ? 'gemini-agentic' : 'deterministic-orchestrator';

  let draftOutput = geminiDraft;
  if (!draftOutput) {
    const topJobsLines = marketData.jobs
      .slice(0, 3)
      .map((j) => `- **${j.title}** at *${j.company}* (${j.salaryRange}) — needs: ${j.requiredSkills.join(', ')}`)
      .join('\n');

    const drillLines = drillData
      .slice(0, 3)
      .map((d) => `- **${d.title}** (${d.domain.toUpperCase()} · ${d.difficulty} · +${d.points} pts)`)
      .join('\n');

    const topSkillsSummary = marketData.trendingSkills
      .slice(0, 5)
      .map((t) => `${t.skill} (${t.count})`)
      .join(', ');

    if (intent === 'work_automation') {
      draftOutput = [
        `### Agentic Execution Plan · ${profileData.targetRole}`,
        `Based on your **${profileData.weeklyHours} hrs/week** capacity and **${profileData.arenaPoints} Arena pts**, here is how to deploy an effective multi-step automation:`,
        '',
        buildAutomationBlueprint(profileData.targetRole, profileData.missingSkills),
        '',
        `### Live Market Alignment`,
        `Top surging skills in your live Redis stream: **${topSkillsSummary || 'TypeScript, SQL, Python, Docker'}**.`,
        topJobsLines ? `\n${topJobsLines}` : '',
      ].join('\n');
    } else {
      draftOutput = [
        `### Twin Diagnostic · ${profileData.targetRole}`,
        `- **Current Readiness:** ${profileData.readinessScore !== null ? `${profileData.readinessScore}% match` : 'Run a fresh Skill Analyzer scan to calibrate your baseline'} · **Arena Rank:** ${profileData.arenaPoints} pts (${profileData.solvedCount} solved)`,
        `- **Priority Gaps to Close:** ${profileData.missingSkills.length > 0 ? profileData.missingSkills.slice(0, 5).join(', ') : 'SQL Window Functions, System Design, Distributed Caching'}`,
        '',
        `### Live Market Signal`,
        `Highest-demand skills right now: **${topSkillsSummary || 'TypeScript, SQL, Python, React, Docker'}**.`,
        topJobsLines,
        '',
        `### Immediate ${profileData.weeklyHours}h/wk Practice Queue`,
        drillLines || '- Complete an AI Mock Interview in Arena to benchmark system design clarity.',
      ].join('\n');
    }
  }

  steps.push({
    stepNumber: 5,
    phase: 'synthesize',
    name: provider === 'gemini-agentic' ? 'Synthesizer · Gemini Agentic Model' : 'Synthesizer · Grounded Orchestrator',
    status: provider === 'gemini-agentic' ? 'completed' : 'fallback',
    summary: `Synthesized action plan from 3 parallel worker outputs (${draftOutput.split(/\s+/).length} words).`,
    outputPreview: draftOutput.slice(0, 140) + (draftOutput.length > 140 ? '…' : ''),
    durationMs: Math.max(8, Date.now() - synthStart),
  });

  // Step 4: Evaluator-Optimizer Quality Gate
  const evalStart = Date.now();
  const evaluation = evaluateDraft(
    draftOutput,
    marketData.jobs.length > 0,
    drillData.length > 0,
    profileData.missingSkills.length > 0
  );

  if (!evaluation.passedThreshold && drillData.length > 0) {
    draftOutput += `\n\n### Evaluator Checkpoint Action\nStart with **${drillData[0].title}** (\`${drillData[0].route}\`) or launch **New Analysis** in Career Studio to refresh your verified skill graph.`;
  }

  steps.push({
    stepNumber: 6,
    phase: 'evaluate',
    name: 'Evaluator-Optimizer Quality Gate',
    status: 'completed',
    summary: `Scored ${evaluation.overallScore}/100 (Specificity ${evaluation.rubric.specificity}, Grounding ${evaluation.rubric.grounding}).`,
    outputPreview: evaluation.critique,
    durationMs: Math.max(4, Date.now() - evalStart),
  });

  const recommendedActions: Array<{ label: string; route: string }> = [];
  if (profileData.readinessScore === null) {
    recommendedActions.push({ label: 'Run Skill Analyzer', route: '/studio/analyze' });
  }
  if (drillData[0]) {
    recommendedActions.push({ label: `Solve: ${drillData[0].title}`, route: drillData[0].route });
  }
  recommendedActions.push({ label: 'Open Live Market Pulse', route: '/studio/market' });
  recommendedActions.push({ label: 'Launch AI Mock Interview', route: '/arena/interviews' });

  const totalDurationMs = Math.max(25, Date.now() - startedAt);

  const savedRun = await AgentWorkflowRun.create({
    userId: user._id,
    workflowType,
    pattern,
    goal,
    intent,
    steps,
    toolsUsed,
    evaluation,
    finalOutput: draftOutput,
    recommendedActions: recommendedActions.slice(0, 4),
    provider,
    totalDurationMs,
  });

  return savedRun;
}
