import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAuth, requireOwnership } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { RateLimiterSet } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { Analysis } from '../models/Analysis.js';
import { Resume } from '../models/Resume.js';
import { RoleBenchmark } from '../models/RoleBenchmark.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { fetchGithubSkills, parseGithubUsername } from '../services/githubSync.js';
import { runSkillGapAnalysis } from '../services/matchingEngine.js';
import { parseResumeBuffer } from '../services/pdfParser.js';
import {
  categorizeUserSkills,
  getAllCatalogSkillNames,
  normalizeSkillList,
} from '../services/skillTaxonomy.js';
import { recordAudit } from '../utils/audit.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

const profileUpdateSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    headline: z.string().trim().max(160).optional().default(''),
    targetRole: z.string().trim().min(2).max(120),
    weeklyHours: z.coerce.number().int().min(1).max(80),
    cgpa: z.coerce.number().min(0).max(10),
    githubUsername: z.string().trim().max(150).optional().default(''),
    linkedinUrl: z
      .string()
      .trim()
      .max(250)
      .refine((v) => !v || /^https?:\/\/(www\.)?linkedin\.com\//i.test(v), 'Enter a valid LinkedIn URL')
      .optional()
      .default(''),
    manualSkills: z.array(z.string().trim().min(1).max(50)).max(60),
  })
  .strict();

const githubSyncSchema = z
  .object({
    githubInput: z.string().trim().min(1).max(150),
  })
  .strict();

const createAnalysisSchema = z
  .object({
    targetRole: z.string().trim().min(2).max(140),
    mode: z.enum(['role', 'jd']).default('role'),
    jobDescription: z.string().trim().max(8000).optional().default(''),
    extraSkills: z.array(z.string().trim().min(1).max(50)).max(50).optional().default([]),
    githubInput: z.string().trim().max(150).optional().default(''),
    resumeId: z.string().optional(),
  })
  .strict();

const DOMAIN_TO_SKILL: Record<string, string> = {
  sql: 'SQL',
  python: 'Python',
  javascript: 'JavaScript',
  java: 'Java',
  cpp: 'C++',
  react: 'React',
  algorithms: 'Algorithms',
  'data-structures': 'Data Structures',
  'system-design': 'System Design',
  ai: 'Machine Learning',
};

export function createStudioRouter(limiters: RateLimiterSet): Router {
  const router = Router();

  // Public role autocomplete & skill catalog
  router.get(
    '/roles',
    asyncHandler(async (req, res) => {
      const q = String(req.query.q || '').trim();
      const filter = q
        ? { title: { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } }
        : {};
      const roles = await RoleBenchmark.find(filter)
        .select('title slug category normalizedSkills')
        .limit(15)
        .lean();
      res.json({ roles, skillCatalog: getAllCatalogSkillNames() });
    })
  );

  router.use(requireAuth);

  router.get(
    '/overview',
    asyncHandler(async (req, res) => {
      const userId = req.authUser!.id;
      const [user, resumes, recentAnalyses, solvedSubmissions] = await Promise.all([
        User.findById(userId).lean(),
        Resume.find({ userId }).sort({ createdAt: -1 }).limit(5).select('originalName extractedSkills createdAt').lean(),
        Analysis.find({ userId }).sort({ createdAt: -1 }).limit(10).lean(),
        Submission.find({ userId, status: 'passed' }).select('domain challengeSlug').lean(),
      ]);

      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      const resumeSkills = resumes.flatMap((r) => r.extractedSkills);
      const arenaSkills = solvedSubmissions.map((s) => DOMAIN_TO_SKILL[s.domain]).filter(Boolean);
      const allSkills = normalizeSkillList([...user.profile.manualSkills, ...resumeSkills, ...arenaSkills]);
      const skillStats = categorizeUserSkills(allSkills);

      const latestAnalysis = recentAnalyses[0] || null;
      const readinessTrend = [...recentAnalyses]
        .reverse()
        .map((a) => ({
          id: a._id.toString(),
          targetRole: a.targetRole,
          score: a.matchScore,
          date: a.createdAt,
        }));

      res.json({
        profile: user.profile,
        allSkills,
        skillStats,
        resumes,
        latestAnalysis,
        recentAnalyses,
        readinessTrend,
      });
    })
  );

  router.put(
    '/profile',
    validate({ body: profileUpdateSchema }),
    asyncHandler(async (req, res) => {
      const data = req.body as z.infer<typeof profileUpdateSchema>;
      const parsedGithub = data.githubUsername ? parseGithubUsername(data.githubUsername) || '' : '';

      const user = await User.findByIdAndUpdate(
        req.authUser!.id,
        {
          $set: {
            'profile.fullName': data.fullName,
            'profile.headline': data.headline,
            'profile.targetRole': data.targetRole,
            'profile.weeklyHours': data.weeklyHours,
            'profile.cgpa': data.cgpa,
            'profile.githubUsername': parsedGithub,
            'profile.linkedinUrl': data.linkedinUrl,
            'profile.manualSkills': normalizeSkillList(data.manualSkills),
          },
        },
        { new: true }
      ).lean();

      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');
      recordAudit(req, 'PROFILE_UPDATED', req.authUser!.id);
      res.json({ profile: user.profile });
    })
  );

  router.post(
    '/github-sync',
    validate({ body: githubSyncSchema }),
    asyncHandler(async (req, res) => {
      const { githubInput } = req.body as z.infer<typeof githubSyncSchema>;
      const gh = await fetchGithubSkills(githubInput);
      if (!gh) {
        throw new AppError('Could not fetch public GitHub repositories for that username.', 404, 'GITHUB_NOT_FOUND');
      }

      await User.findByIdAndUpdate(req.authUser!.id, {
        $set: { 'profile.githubUsername': gh.username },
      });

      res.json({ github: gh });
    })
  );

  router.post(
    '/resumes',
    limiters.uploadLimiter,
    upload.single('resume'),
    asyncHandler(async (req, res) => {
      if (!req.file) {
        throw new AppError('Please attach a PDF or TXT resume file.', 400, 'FILE_REQUIRED');
      }

      const parsed = await parseResumeBuffer(req.file.buffer, req.file.originalname);
      const storageKey = `${req.authUser!.id}/${crypto.randomUUID()}`;

      const resume = await Resume.create({
        userId: req.authUser!.id,
        originalName: req.file.originalname.slice(0, 180),
        storageKey,
        mimeType: parsed.mimeType,
        sizeBytes: req.file.size,
        contentHash: parsed.contentHash,
        extractedText: parsed.extractedText,
        extractedSkills: parsed.extractedSkills,
      });

      recordAudit(req, 'RESUME_UPLOAD', req.authUser!.id, {
        resumeId: resume._id.toString(),
        skillsFound: parsed.extractedSkills.length,
      });

      res.status(201).json({
        resume: {
          id: resume._id.toString(),
          originalName: resume.originalName,
          sizeBytes: resume.sizeBytes,
          extractedSkills: resume.extractedSkills,
          createdAt: resume.createdAt,
        },
      });
    })
  );

  router.get(
    '/resumes',
    asyncHandler(async (req, res) => {
      const resumes = await Resume.find({ userId: req.authUser!.id })
        .sort({ createdAt: -1 })
        .limit(20)
        .select('originalName mimeType sizeBytes extractedSkills createdAt')
        .lean();
      res.json({ resumes });
    })
  );

  router.post(
    '/analyses',
    validate({ body: createAnalysisSchema }),
    asyncHandler(async (req, res) => {
      const body = req.body as z.infer<typeof createAnalysisSchema>;
      if (body.mode === 'jd' && body.jobDescription.trim().length < 30) {
        throw new AppError('Please paste at least 30 characters of the Job Description.', 400, 'JD_TOO_SHORT');
      }

      const user = await User.findById(req.authUser!.id).lean();
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      // Resume skills (specific resume if selected, else latest)
      const resumeQuery = body.resumeId
        ? Resume.findOne({ _id: body.resumeId, userId: user._id }).lean()
        : Resume.findOne({ userId: user._id }).sort({ createdAt: -1 }).lean();
      const resumeDoc = await resumeQuery;

      // GitHub skills
      const ghSource = body.githubInput || user.profile.githubUsername;
      const ghResult = ghSource ? await fetchGithubSkills(ghSource) : null;

      // Arena verified skills
      const passedDomains = await Submission.distinct('domain', { userId: user._id, status: 'passed' });
      const arenaSolvedSkills = passedDomains.map((d) => DOMAIN_TO_SKILL[d]).filter(Boolean);

      const computed = await runSkillGapAnalysis({
        targetRole: body.targetRole,
        mode: body.mode,
        jobDescription: body.jobDescription,
        resumeSkills: resumeDoc?.extractedSkills || [],
        manualSkills: [...user.profile.manualSkills, ...body.extraSkills],
        githubSkills: ghResult?.verifiedSkills || [],
        arenaSolvedSkills,
        weeklyHours: user.profile.weeklyHours,
        cgpa: user.profile.cgpa,
      });

      const saved = await Analysis.create({
        userId: user._id,
        targetRole: computed.targetRole,
        mode: computed.mode,
        jobDescriptionSnippet: body.jobDescription.slice(0, 1200),
        matchScore: computed.matchScore,
        breakdown: computed.breakdown,
        evaluatedSkills: computed.evaluatedSkills,
        matchedSkills: computed.matchedSkills,
        verifiedSkills: computed.verifiedSkills,
        framingGaps: computed.framingGaps,
        missingSkills: computed.missingSkills,
        roadmap: computed.roadmap,
      });

      recordAudit(req, 'ANALYSIS_CREATED', user._id, {
        analysisId: saved._id.toString(),
        targetRole: saved.targetRole,
        matchScore: saved.matchScore,
      });

      res.status(201).json({ analysis: saved });
    })
  );

  // Cursor/page paginated analysis history for 50k scale
  router.get(
    '/analyses',
    asyncHandler(async (req, res) => {
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
      const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
      const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

      const query: Record<string, unknown> = { userId: req.authUser!.id };
      if (cursor) {
        query.createdAt = { $lt: new Date(cursor) };
      }
      if (search) {
        query.targetRole = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      }

      const items = await Analysis.find(query)
        .sort({ createdAt: -1 })
        .limit(limit + 1)
        .select('targetRole mode matchScore missingSkills roadmap createdAt')
        .lean();

      const hasMore = items.length > limit;
      const results = hasMore ? items.slice(0, limit) : items;
      const nextCursor = hasMore ? results[results.length - 1].createdAt.toISOString() : null;

      res.json({ analyses: results, nextCursor, hasMore });
    })
  );

  router.get(
    '/analyses/:id',
    requireOwnership(Analysis),
    asyncHandler(async (req, res) => {
      const analysis = await Analysis.findById(req.params.id).lean();
      if (!analysis) throw new AppError('Analysis not found', 404, 'NOT_FOUND');
      res.json({ analysis });
    })
  );

  router.patch(
    '/analyses/:id/roadmap/:itemId',
    requireOwnership(Analysis),
    asyncHandler(async (req, res) => {
      const analysis = await Analysis.findById(req.params.id);
      if (!analysis) throw new AppError('Analysis not found', 404, 'NOT_FOUND');

      const item = analysis.roadmap.find((r) => r.id === req.params.itemId);
      if (!item) throw new AppError('Roadmap item not found', 404, 'NOT_FOUND');

      item.completed = Boolean(req.body?.completed);
      await analysis.save();

      res.json({ analysis });
    })
  );

  router.delete(
    '/analyses/:id',
    requireOwnership(Analysis),
    asyncHandler(async (req, res) => {
      await Analysis.findByIdAndDelete(req.params.id);
      recordAudit(req, 'ANALYSIS_DELETED', req.authUser!.id, { analysisId: req.params.id });
      res.json({ ok: true });
    })
  );

  return router;
}
