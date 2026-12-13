import crypto from 'node:crypto';
import { Request, Response, Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { getGlobalSettings } from '../models/PlatformSetting.js';
import { Resume } from '../models/Resume.js';
import { IUser, User } from '../models/User.js';
import { issueAndSendOtp, verifyOtpCode } from '../services/emailService.js';
import { sendSkillMatchedJobsToUser } from '../services/jobAlertService.js';
import { normalizeSkillList } from '../services/skillTaxonomy.js';
import { recordAudit } from '../utils/audit.js';
import {
  REFRESH_COOKIE_NAME,
  clearRefreshCookie,
  generateOpaqueRefreshToken,
  hashPassword,
  hashToken,
  setRefreshCookie,
  signAccessToken,
  verifyPassword,
} from '../utils/tokenService.js';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must include an uppercase letter')
      .regex(/[a-z]/, 'Password must include a lowercase letter')
      .regex(/[0-9]/, 'Password must include a digit'),
    targetRole: z.string().trim().min(2).max(120).optional(),
    weeklyHours: z.coerce.number().int().min(1).max(80).optional(),
    cgpa: z.coerce.number().min(0).max(10).optional(),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
    password: z.string().min(1).max(128),
  })
  .strict();

const sendOtpSchema = z
  .object({
    email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
    purpose: z.enum(['verify_email', 'login_otp']).default('login_otp'),
  })
  .strict();

const verifyOtpSchema = z
  .object({
    email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
    code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  })
  .strict();

const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
  })
  .strict();

const resetPasswordSchema = z
  .object({
    email: z.string().trim().email().max(150).transform((v) => v.toLowerCase()),
    code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must include an uppercase letter')
      .regex(/[a-z]/, 'Password must include a lowercase letter')
      .regex(/[0-9]/, 'Password must include a digit'),
  })
  .strict();

const emailPrefsSchema = z
  .object({
    jobAlerts: z.boolean().optional(),
    systemUpdates: z.boolean().optional(),
    digestFrequency: z.enum(['instant', 'daily', 'weekly']).optional(),
  })
  .strict();

async function issueSessionTokens(
  req: Request,
  res: Response,
  userId: string,
  role: 'user' | 'mentor' | 'admin',
  username: string,
  familyId?: string
): Promise<string> {
  const accessToken = signAccessToken({ sub: userId, role, username });
  const rawRefresh = generateOpaqueRefreshToken();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId,
    tokenHash: hashToken(rawRefresh),
    familyId: familyId || crypto.randomUUID(),
    userAgent: (req.headers['user-agent'] || '').slice(0, 200),
    ip: req.ip || '',
    expiresAt,
  });

  setRefreshCookie(res, rawRefresh);
  return accessToken;
}

function serializeUser(
  user: Pick<
    IUser,
    | '_id'
    | 'email'
    | 'username'
    | 'role'
    | 'plan'
    | 'planStatus'
    | 'planExpiresAt'
    | 'agentRunsUsed'
    | 'emailVerified'
    | 'emailPreferences'
    | 'profile'
  >
) {
  return {
    id: user._id.toString(),
    email: user.email,
    username: user.username,
    role: user.role,
    plan: user.plan || 'free',
    planStatus: user.planStatus || 'active',
    planExpiresAt: user.planExpiresAt || null,
    agentRunsUsed: user.agentRunsUsed ?? 0,
    emailVerified: Boolean(user.emailVerified),
    emailPreferences: user.emailPreferences || { jobAlerts: true, systemUpdates: true, digestFrequency: 'daily' },
    profile: user.profile,
  };
}

export function createAuthRouter(): Router {
  const router = Router();

  router.post(
    '/register',
    validate({ body: registerSchema }),
    asyncHandler(async (req, res) => {
      const settings = await getGlobalSettings();
      if (!settings.allowRegistrations) {
        throw new AppError('New registrations are currently paused by an administrator.', 403, 'REGISTRATIONS_PAUSED');
      }

      const { fullName, email, password, targetRole, weeklyHours, cgpa } = req.body as z.infer<typeof registerSchema>;

      const existing = await User.findOne({ email }).select('_id').lean();
      if (existing) {
        throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
      }

      const baseHandle = email
        .split('@')[0]
        .replace(/[^a-z0-9]/gi, '')
        .toLowerCase()
        .slice(0, 20) || 'user';
      const suffix = crypto.randomBytes(2).toString('hex');
      const username = `${baseHandle}_${suffix}`;

      const passwordHash = await hashPassword(password);
      const user = await User.create({
        email,
        username,
        passwordHash,
        role: 'user',
        lastLoginAt: new Date(),
        profile: {
          fullName,
          targetRole: targetRole || 'Software Engineer',
          weeklyHours: weeklyHours ?? 10,
          cgpa: cgpa ?? 0,
        },
      });

      const accessToken = await issueSessionTokens(req, res, user._id.toString(), user.role, user.username);
      recordAudit(req, 'REGISTER', user._id);

      let otpPreview: string | undefined;
      try {
        const otpRes = await issueAndSendOtp({
          email: user.email,
          purpose: 'verify_email',
          userId: user._id.toString(),
          userName: user.profile.fullName || user.username,
        });
        otpPreview = otpRes.devOtpPreview;
      } catch {
        // Non-blocking: registration still succeeds even if SMTP is temporarily unreachable
      }

      res.status(201).json({
        accessToken,
        user: serializeUser(user),
        ...(otpPreview ? { devOtpPreview: otpPreview } : {}),
      });
    })
  );

  router.post(
    '/login',
    validate({ body: loginSchema }),
    asyncHandler(async (req, res) => {
      const { email, password } = req.body as z.infer<typeof loginSchema>;
      const user = await User.findOne({ email }).select('+passwordHash +failedLoginAttempts +lockUntil');

      if (!user) {
        recordAudit(req, 'LOGIN_FAILED', undefined, { email });
        throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
      }

      if (!user.isActive) {
        recordAudit(req, 'LOGIN_FAILED', user._id, { reason: 'suspended' });
        throw new AppError('This account has been suspended. Contact support for assistance.', 403, 'ACCOUNT_SUSPENDED');
      }

      if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
        const minsLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
        throw new AppError(
          `Account temporarily locked due to failed attempts. Try again in ${minsLeft} minute(s).`,
          423,
          'ACCOUNT_LOCKED'
        );
      }

      const valid = await verifyPassword(user.passwordHash, password);
      if (!valid) {
        user.failedLoginAttempts += 1;
        if (user.failedLoginAttempts >= 5) {
          user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
          user.failedLoginAttempts = 0;
        }
        await user.save();
        recordAudit(req, 'LOGIN_FAILED', user._id);
        throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
      }

      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      user.lastLoginAt = new Date();
      await user.save();

      const accessToken = await issueSessionTokens(req, res, user._id.toString(), user.role, user.username);
      recordAudit(req, 'LOGIN', user._id);

      res.json({
        accessToken,
        user: serializeUser(user),
      });
    })
  );

  router.post(
    '/refresh',
    asyncHandler(async (req, res) => {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      if (!rawToken) {
        throw new AppError('Refresh session missing', 401, 'NO_REFRESH_TOKEN');
      }

      const tokenHash = hashToken(rawToken);
      const tokenDoc = await RefreshToken.findOne({ tokenHash });

      if (!tokenDoc) {
        clearRefreshCookie(res);
        throw new AppError('Invalid refresh session', 401, 'INVALID_REFRESH_TOKEN');
      }

      // Reuse detection: if a previously rotated/revoked token is replayed, revoke entire family
      if (tokenDoc.revokedAt !== null) {
        await RefreshToken.updateMany(
          { familyId: tokenDoc.familyId, revokedAt: null },
          { $set: { revokedAt: new Date() } }
        );
        clearRefreshCookie(res);
        recordAudit(req, 'TOKEN_REUSE_DETECTED', tokenDoc.userId, { familyId: tokenDoc.familyId });
        throw new AppError('Session compromised. Please sign in again.', 401, 'TOKEN_REUSE_DETECTED');
      }

      if (tokenDoc.expiresAt.getTime() < Date.now()) {
        clearRefreshCookie(res);
        throw new AppError('Session expired. Please sign in again.', 401, 'REFRESH_EXPIRED');
      }

      const user = await User.findById(tokenDoc.userId).lean();
      if (!user || !user.isActive) {
        clearRefreshCookie(res);
        throw new AppError('User account unavailable', 401, 'ACCOUNT_UNAVAILABLE');
      }

      const nextRaw = generateOpaqueRefreshToken();
      const nextHash = hashToken(nextRaw);

      tokenDoc.revokedAt = new Date();
      tokenDoc.replacedByTokenHash = nextHash;
      await tokenDoc.save();

      await RefreshToken.create({
        userId: user._id,
        tokenHash: nextHash,
        familyId: tokenDoc.familyId,
        userAgent: (req.headers['user-agent'] || '').slice(0, 200),
        ip: req.ip || '',
        expiresAt: new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000),
      });

      setRefreshCookie(res, nextRaw);
      const accessToken = signAccessToken({
        sub: user._id.toString(),
        role: user.role,
        username: user.username,
      });

      res.json({
        accessToken,
        user: serializeUser(user),
      });
    })
  );

  router.post(
    '/logout',
    asyncHandler(async (req, res) => {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
      if (rawToken) {
        const tokenHash = hashToken(rawToken);
        const doc = await RefreshToken.findOneAndUpdate(
          { tokenHash, revokedAt: null },
          { $set: { revokedAt: new Date() } }
        );
        if (doc) recordAudit(req, 'LOGOUT', doc.userId);
      }
      clearRefreshCookie(res);
      res.json({ ok: true });
    })
  );

  router.post(
    '/send-otp',
    validate({ body: sendOtpSchema }),
    asyncHandler(async (req, res) => {
      const { email, purpose } = req.body as z.infer<typeof sendOtpSchema>;
      const user = await User.findOne({ email }).select('_id email username isActive profile.fullName').lean();

      if (user && user.isActive) {
        const otpRes = await issueAndSendOtp({
          email: user.email,
          purpose,
          userId: user._id.toString(),
          userName: user.profile?.fullName || user.username,
        });
        res.json({
          ok: true,
          message: 'If an account matches this email, a 6-digit OTP has been sent.',
          ...(otpRes.devOtpPreview ? { devOtpPreview: otpRes.devOtpPreview } : {}),
        });
        return;
      }

      res.json({
        ok: true,
        message: 'If an account matches this email, a 6-digit OTP has been sent.',
      });
    })
  );

  router.post(
    '/verify-email',
    validate({ body: verifyOtpSchema }),
    asyncHandler(async (req, res) => {
      const { email, code } = req.body as z.infer<typeof verifyOtpSchema>;
      const check = await verifyOtpCode({ email, purpose: 'verify_email', code });
      if (!check.ok) {
        throw new AppError(check.reason || 'Invalid verification code', 400, 'INVALID_OTP');
      }

      const user = await User.findOneAndUpdate(
        { email },
        { $set: { emailVerified: true } },
        { new: true }
      );
      if (!user) throw new AppError('Account not found', 404, 'NOT_FOUND');

      recordAudit(req, 'EMAIL_VERIFIED', user._id);
      res.json({ ok: true, user: serializeUser(user) });
    })
  );

  router.post(
    '/login-otp',
    validate({ body: verifyOtpSchema }),
    asyncHandler(async (req, res) => {
      const { email, code } = req.body as z.infer<typeof verifyOtpSchema>;
      const check = await verifyOtpCode({ email, purpose: 'login_otp', code });
      if (!check.ok) {
        recordAudit(req, 'LOGIN_FAILED', undefined, { email, method: 'otp' });
        throw new AppError(check.reason || 'Invalid OTP', 401, 'INVALID_OTP');
      }

      const user = await User.findOne({ email });
      if (!user) throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
      if (!user.isActive) throw new AppError('This account has been suspended.', 403, 'ACCOUNT_SUSPENDED');

      user.emailVerified = true;
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      user.lastLoginAt = new Date();
      await user.save();

      const accessToken = await issueSessionTokens(req, res, user._id.toString(), user.role, user.username);
      recordAudit(req, 'LOGIN', user._id, { method: 'otp' });

      res.json({
        accessToken,
        user: serializeUser(user),
      });
    })
  );

  router.post(
    '/forgot-password',
    validate({ body: forgotPasswordSchema }),
    asyncHandler(async (req, res) => {
      const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
      const user = await User.findOne({ email }).select('_id email username isActive profile.fullName').lean();

      let devOtpPreview: string | undefined;
      if (user && user.isActive) {
        const otpRes = await issueAndSendOtp({
          email: user.email,
          purpose: 'forgot_password',
          userId: user._id.toString(),
          userName: user.profile?.fullName || user.username,
        });
        devOtpPreview = otpRes.devOtpPreview;
      }

      res.json({
        ok: true,
        message: 'If that email exists in Skill-Twin, a 6-digit password reset code has been sent.',
        ...(devOtpPreview ? { devOtpPreview } : {}),
      });
    })
  );

  router.post(
    '/reset-password',
    validate({ body: resetPasswordSchema }),
    asyncHandler(async (req, res) => {
      const { email, code, newPassword } = req.body as z.infer<typeof resetPasswordSchema>;
      const check = await verifyOtpCode({ email, purpose: 'forgot_password', code });
      if (!check.ok) {
        throw new AppError(check.reason || 'Invalid or expired reset code', 400, 'INVALID_OTP');
      }

      const user = await User.findOne({ email });
      if (!user) throw new AppError('Account not found', 404, 'NOT_FOUND');

      user.passwordHash = await hashPassword(newPassword);
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      user.emailVerified = true;
      await user.save();

      // Revoke existing refresh sessions on password change
      await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
      clearRefreshCookie(res);
      recordAudit(req, 'PASSWORD_RESET', user._id);

      res.json({ ok: true, message: 'Password updated cleanly. You can now sign in.' });
    })
  );

  router.patch(
    '/email-preferences',
    requireAuth,
    validate({ body: emailPrefsSchema }),
    asyncHandler(async (req, res) => {
      const updates = req.body as z.infer<typeof emailPrefsSchema>;
      const user = await User.findById(req.authUser!.id);
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      user.emailPreferences = {
        jobAlerts: updates.jobAlerts ?? user.emailPreferences?.jobAlerts ?? true,
        systemUpdates: updates.systemUpdates ?? user.emailPreferences?.systemUpdates ?? true,
        digestFrequency: updates.digestFrequency ?? user.emailPreferences?.digestFrequency ?? 'daily',
      };
      await user.save();
      res.json({ ok: true, user: serializeUser(user) });
    })
  );

  router.post(
    '/send-job-digest-me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await User.findById(req.authUser!.id);
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      const result = await sendSkillMatchedJobsToUser(user);
      res.json({ ok: true, ...result });
    })
  );

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await User.findById(req.authUser!.id).lean();
      if (!user) throw new AppError('User not found', 404, 'NOT_FOUND');

      const resumes = await Resume.find({ userId: user._id }).select('extractedSkills').lean();
      const resumeSkills = resumes.flatMap((r) => r.extractedSkills);
      const aggregatedSkills = normalizeSkillList([...user.profile.manualSkills, ...resumeSkills]);

      res.json({
        user: {
          ...serializeUser(user),
          aggregatedSkills,
        },
      });
    })
  );

  return router;
}
