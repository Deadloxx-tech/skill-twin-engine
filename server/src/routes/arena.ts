import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireOwnership } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { RateLimiterSet } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { Analysis } from '../models/Analysis.js';
import { Challenge } from '../models/Challenge.js';
import { InterviewSession, InterviewTrack } from '../models/InterviewSession.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import {
  askKodaChallengeAssistant,
  generateInterviewFollowUp,
  getInterviewOpeningPrompt,
} from '../services/kodaAgent.js';
import { executeChallengeCode } from '../services/sandboxRunner.js';

const executeSchema = z
  .object({
    language: z.string().trim().min(1).max(30),
    code: z.string().min(1).max(50000),
    mode: z.enum(['run', 'submit']).default('run'),
  })
  .strict();

const kodaSchema = z
  .object({
    mode: z.enum(['hint', 'explain_error', 'complexity', 'chat']).default('chat'),
    language: z.string().trim().min(1).max(30),
    code: z.string().max(50000).default(''),
    userMessage: z.string().trim().max(1000).optional(),
    lastError: z.string().trim().max(1000).optional(),
  })
  .strict();

const startInterviewSchema = z
  .object({
    track: z.enum(['technical-screen', 'coding', 'system-design', 'ai-fluency']),
    targetRole: z.string().trim().min(2).max(120).optional(),
  })
  .strict();

const respondInterviewSchema = z
  .object({
    answer: z.string().trim().min(2).max(5000),
    finish: z.boolean().optional().default(false),
  })
  .strict();

const DOMAIN_META = [
  { slug: 'sql', label: 'SQL', description: 'Relational queries, joins, aggregations, and analytics' },
  { slug: 'python', label: 'Python', description: 'Data structures, string processing, and scripting' },
  { slug: 'javascript', label: 'JavaScript', description: 'Async patterns, arrays, closures, and APIs' },
  { slug: 'algorithms', label: 'Algorithms', description: 'Sorting, searching, greedy, and dynamic programming' },
  { slug: 'data-structures', label: 'Data Structures', description: 'Stacks, queues, trees, graphs, and heaps' },
  { slug: 'react', label: 'React', description: 'Component state, hooks, and UI logic challenges' },
  { slug: 'java', label: 'Java', description: 'OOP, collections, and backend concurrency fundamentals' },
  { slug: 'cpp', label: 'C++', description: 'Memory efficiency, STL, and competitive algorithms' },
  { slug: 'system-design', label: 'System Design', description: 'Scalability, caching, sharding, and architecture' },
  { slug: 'ai', label: 'Artificial Intelligence', description: 'ML metrics, vector search, and prompt engineering' },
];

export function createArenaRouter(limiters: RateLimiterSet): Router {
  const router = Router();
  router.use(requireAuth);

  router.get(
    '/overview',
    asyncHandler(async (req, res) => {
      const userId = req.authUser!.id;
      const [user, countsByDomain, latestAnalysis, recentInterviews] = await Promise.all([
        User.findById(userId).select('profile').lean(),
        Challenge.aggregate([
          { $group: { _id: '$domain', total: { $sum: 1 }, totalPoints: { $sum: '$maxScore' } } },
        ]),
        Analysis.findOne({ userId }).sort({ createdAt: -1 }).select('targetRole missingSkills').lean(),
        InterviewSession.find({ userId }).sort({ createdAt: -1 }).limit(5).select('track targetRole status overallScore createdAt').lean(),
      ]);

      const solvedSet = new Set(user?.profile.arenaSolvedSlugs || []);
      const solvedChallenges = solvedSet.size
        ? await Challenge.find({ slug: { $in: Array.from(solvedSet) } }).select('domain slug maxScore').lean()
        : [];

      const countMap = new Map<string, { total: number; totalPoints: number }>();
      for (const row of countsByDomain) {
        countMap.set(row._id, { total: row.total, totalPoints: row.totalPoints });
      }

      const domains = DOMAIN_META.map((d) => {
        const stats = countMap.get(d.slug) || { total: 0, totalPoints: 0 };
        const solvedInDomain = solvedChallenges.filter((c) => c.domain === d.slug).length;
        const progressPercent = stats.total > 0 ? Math.round((solvedInDomain / stats.total) * 100) : 0;
        return {
          ...d,
          totalChallenges: stats.total,
          solvedChallenges: solvedInDomain,
          progressPercent,
        };
      });

      const activePractice = domains.filter((d) => d.solvedChallenges > 0 || d.slug === 'sql' || d.slug === 'javascript').slice(0, 4);

      const mockInterviewCards = [
        {
          track: 'technical-screen',
          title: 'Technical Screen',
          duration: '30 min',
          description: 'Practice a recruiter & fundamentals screen covering APIs, databases, and engineering judgment.',
        },
        {
          track: 'coding',
          title: 'Coding Interview',
          duration: '60 min',
          description: 'Solve algorithmic and data structure problems while explaining time and space trade-offs to Koda.',
        },
        {
          track: 'system-design',
          title: 'System Design',
          duration: '60 min',
          description: 'Architect scalable distributed services with Redis caching, WebSockets, and database partitioning.',
        },
        {
          track: 'ai-fluency',
          title: 'AI Fluency',
          duration: '20 min',
          description: 'Demonstrate practical AI engineering: RAG reliability, evaluation harnesses, and latency control.',
        },
      ];

      const recommendedPrepKit = {
        title: `${latestAnalysis?.targetRole || user?.profile.targetRole || 'Software Engineer'} Prep Kit`,
        missingFocus: (latestAnalysis?.missingSkills || []).slice(0, 4).map((m) => m.skill),
        challengeCount: domains.reduce((acc, d) => acc + d.totalChallenges, 0),
        mockInterviews: 4,
      };

      res.json({
        arenaPoints: user?.profile.arenaPoints || 0,
        solvedCount: solvedSet.size,
        activePractice,
        domains,
        mockInterviewCards,
        recommendedPrepKit,
        recentInterviews,
      });
    })
  );

  router.get(
    '/domains/:domain',
    asyncHandler(async (req, res) => {
      const domain = String(req.params.domain || '').toLowerCase();
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'all';
      const skillTier = typeof req.query.skillTier === 'string' ? req.query.skillTier : 'all';
      const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : 'all';
      const subdomain = typeof req.query.subdomain === 'string' ? req.query.subdomain : 'all';

      const user = await User.findById(req.authUser!.id).select('profile.arenaSolvedSlugs profile.arenaPoints').lean();
      const solvedSet = new Set(user?.profile.arenaSolvedSlugs || []);

      const allDomainChallenges = await Challenge.find({ domain })
        .sort({ order: 1, maxScore: 1 })
        .select('slug title domain subdomain skillTier difficulty maxScore successRate shortDescription')
        .lean();

      const subdomains = Array.from(new Set(allDomainChallenges.map((c) => c.subdomain)));
      const domainSolved = allDomainChallenges.filter((c) => solvedSet.has(c.slug));
      const domainPoints = domainSolved.reduce((acc, c) => acc + c.maxScore, 0);
      const maxDomainPoints = allDomainChallenges.reduce((acc, c) => acc + c.maxScore, 0) || 100;
      const starSize = Math.max(30, Math.ceil(maxDomainPoints / 5));
      const stars = Math.min(5, Math.floor(domainPoints / starSize));
      const pointsToNextStar = Math.max(0, (stars + 1) * starSize - domainPoints);

      const filtered = allDomainChallenges
        .map((c) => ({ ...c, solved: solvedSet.has(c.slug) }))
        .filter((c) => {
          if (statusFilter === 'solved' && !c.solved) return false;
          if (statusFilter === 'unsolved' && c.solved) return false;
          if (skillTier !== 'all' && c.skillTier !== skillTier) return false;
          if (difficulty !== 'all' && c.difficulty !== difficulty) return false;
          if (subdomain !== 'all' && c.subdomain !== subdomain) return false;
          return true;
        });

      const meta = DOMAIN_META.find((d) => d.slug === domain) || {
        slug: domain,
        label: domain.toUpperCase(),
        description: 'Interactive coding and technical practice track.',
      };

      res.json({
        domain: meta,
        stats: {
          domainPoints,
          maxDomainPoints,
          stars,
          pointsToNextStar,
          totalCount: allDomainChallenges.length,
          solvedCount: domainSolved.length,
        },
        facets: { subdomains },
        challenges: filtered,
      });
    })
  );

  router.get(
    '/challenges/:slug',
    asyncHandler(async (req, res) => {
      const challenge = await Challenge.findOne({ slug: String(req.params.slug || '').toLowerCase() }).lean();
      if (!challenge) throw new AppError('Challenge not found', 404, 'CHALLENGE_NOT_FOUND');

      const [user, submissions] = await Promise.all([
        User.findById(req.authUser!.id).select('profile.arenaSolvedSlugs').lean(),
        Submission.find({ userId: req.authUser!.id, challengeSlug: challenge.slug })
          .sort({ createdAt: -1 })
          .limit(8)
          .select('language status score executionTimeMs outputSummary mode createdAt')
          .lean(),
      ]);

      const safeChallenge = {
        ...challenge,
        testCases: challenge.testCases.filter((t) => !t.isHidden),
        sqlSetup: challenge.sqlSetup
          ? { tableDescriptions: challenge.sqlSetup.tableDescriptions }
          : undefined,
      };

      res.json({
        challenge: safeChallenge,
        solved: (user?.profile.arenaSolvedSlugs || []).includes(challenge.slug),
        submissions,
      });
    })
  );

  router.post(
    '/challenges/:slug/execute',
    limiters.codeRunLimiter,
    validate({ body: executeSchema }),
    asyncHandler(async (req, res) => {
      const { language, code, mode } = req.body as z.infer<typeof executeSchema>;
      const challenge = await Challenge.findOne({ slug: String(req.params.slug || '').toLowerCase() });
      if (!challenge) throw new AppError('Challenge not found', 404, 'CHALLENGE_NOT_FOUND');

      const result = await executeChallengeCode(challenge, language, code, mode);
      const earnedScore = mode === 'submit' && result.status === 'passed' ? challenge.maxScore : 0;

      const submission = await Submission.create({
        userId: req.authUser!.id,
        challengeSlug: challenge.slug,
        domain: challenge.domain,
        language,
        code,
        mode,
        status: result.status,
        score: earnedScore,
        executionTimeMs: result.executionTimeMs,
        outputSummary: result.outputSummary,
        testResults: result.testResults,
      });

      let newlySolved = false;
      if (mode === 'submit' && result.status === 'passed') {
        const updated = await User.findOneAndUpdate(
          {
            _id: req.authUser!.id,
            'profile.arenaSolvedSlugs': { $ne: challenge.slug },
          },
          {
            $addToSet: { 'profile.arenaSolvedSlugs': challenge.slug },
            $inc: { 'profile.arenaPoints': challenge.maxScore },
          },
          { new: true }
        ).lean();
        newlySolved = Boolean(updated);
      }

      res.json({
        submissionId: submission._id.toString(),
        newlySolved,
        earnedScore,
        ...result,
      });
    })
  );

  router.post(
    '/challenges/:slug/koda',
    limiters.aiLimiter,
    validate({ body: kodaSchema }),
    asyncHandler(async (req, res) => {
      const body = req.body as z.infer<typeof kodaSchema>;
      const challenge = await Challenge.findOne({ slug: String(req.params.slug || '').toLowerCase() });
      if (!challenge) throw new AppError('Challenge not found', 404, 'CHALLENGE_NOT_FOUND');

      const response = await askKodaChallengeAssistant({
        challenge,
        code: body.code,
        language: body.language,
        mode: body.mode,
        userMessage: body.userMessage,
        lastError: body.lastError,
      });

      res.json(response);
    })
  );

  // AI Mock Interviews
  router.get(
    '/interviews',
    asyncHandler(async (req, res) => {
      const sessions = await InterviewSession.find({ userId: req.authUser!.id })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();
      res.json({ sessions });
    })
  );

  router.post(
    '/interviews',
    limiters.aiLimiter,
    validate({ body: startInterviewSchema }),
    asyncHandler(async (req, res) => {
      const { track, targetRole } = req.body as z.infer<typeof startInterviewSchema>;
      const user = await User.findById(req.authUser!.id).select('profile.targetRole').lean();
      const role = targetRole || user?.profile.targetRole || 'Software Engineer';

      const durationMap: Record<InterviewTrack, number> = {
        'technical-screen': 30,
        coding: 60,
        'system-design': 60,
        'ai-fluency': 20,
      };

      const opening = getInterviewOpeningPrompt(track, role);
      const session = await InterviewSession.create({
        userId: req.authUser!.id,
        track,
        targetRole: role,
        durationMinutes: durationMap[track],
        status: 'active',
        messages: [{ role: 'interviewer', content: opening, timestamp: new Date() }],
      });

      res.status(201).json({ session });
    })
  );

  router.get(
    '/interviews/:id',
    requireOwnership(InterviewSession),
    asyncHandler(async (req, res) => {
      const session = await InterviewSession.findById(req.params.id).lean();
      if (!session) throw new AppError('Interview session not found', 404, 'NOT_FOUND');
      res.json({ session });
    })
  );

  router.post(
    '/interviews/:id/respond',
    limiters.aiLimiter,
    requireOwnership(InterviewSession),
    validate({ body: respondInterviewSchema }),
    asyncHandler(async (req, res) => {
      const { answer, finish } = req.body as z.infer<typeof respondInterviewSchema>;
      const session = await InterviewSession.findById(req.params.id);
      if (!session) throw new AppError('Interview session not found', 404, 'NOT_FOUND');
      if (session.status === 'completed') {
        throw new AppError('This mock interview is already completed.', 400, 'INTERVIEW_COMPLETED');
      }

      session.messages.push({ role: 'candidate', content: answer, timestamp: new Date() });

      const ai = await generateInterviewFollowUp({
        track: session.track,
        targetRole: session.targetRole,
        history: session.messages.map((m) => ({ role: m.role, content: m.content })),
        candidateAnswer: answer,
        finish,
      });

      session.messages.push({ role: 'interviewer', content: ai.reply, timestamp: new Date() });

      if (finish && ai.rubric && ai.overallScore !== undefined) {
        session.status = 'completed';
        session.rubric = ai.rubric;
        session.overallScore = ai.overallScore;
        session.feedbackSummary = ai.reply;
        await User.findByIdAndUpdate(req.authUser!.id, {
          $inc: { 'profile.arenaPoints': Math.round(ai.overallScore / 4) },
        });
      }

      await session.save();
      res.json({ session });
    })
  );

  return router;
}
