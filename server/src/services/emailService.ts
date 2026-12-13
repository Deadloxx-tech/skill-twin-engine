import crypto from 'node:crypto';
import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env.js';
import { EmailCategory, EmailLog } from '../models/EmailLog.js';
import { OtpCode, OtpPurpose } from '../models/OtpCode.js';
import { hashToken } from '../utils/tokenService.js';

let cachedTransporter: Transporter | null = null;

function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

function parseFromHeader(fromRaw: string): { name: string; email: string } {
  const match = fromRaw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim() || 'Skill-Twin', email: match[2].trim() };
  }
  return { name: 'Skill-Twin', email: fromRaw.trim() || 'noreply@skilltwin.dev' };
}

async function sendViaResend(params: {
  toEmail: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.SMTP_FROM || 'Skill-Twin <onboarding@resend.dev>',
      to: [params.toEmail],
      subject: params.subject,
      text: params.text,
      html: params.html,
    }),
  });
  if (!res.ok) {
    return { ok: false, error: await res.text() };
  }
  const data = (await res.json()) as { id?: string };
  return { ok: true, id: data.id };
}

async function sendViaBrevo(params: {
  toEmail: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const sender = parseFromHeader(env.SMTP_FROM || env.SMTP_USER || 'Skill-Twin <noreply@skilltwin.dev>');
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender,
      to: [{ email: params.toEmail }],
      subject: params.subject,
      textContent: params.text,
      htmlContent: params.html,
    }),
  });
  if (!res.ok) {
    return { ok: false, error: await res.text() };
  }
  const data = (await res.json()) as { messageId?: string };
  return { ok: true, id: data.messageId };
}

function getTransporter(): Transporter | null {
  if (!isSmtpConfigured()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE === 'true' || env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
}

function wrapEmailLayout(title: string, badge: string, bodyHtml: string): string {
  return `<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#f4f3ef;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#141514;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid rgba(20,21,20,0.1);border-radius:18px;overflow:hidden;">
    <div style="background:#141514;color:#f4f3ef;padding:20px 26px;display:flex;justify-content:space-between;align-items:center;">
      <div style="font-size:16px;font-weight:700;letter-spacing:-0.02em;">skilltwin</div>
      <div style="font-size:11px;font-family:monospace;text-transform:uppercase;color:#8da887;">${badge}</div>
    </div>
    <div style="padding:26px;">
      <h1 style="margin:0 0 12px;font-size:21px;font-weight:600;letter-spacing:-0.02em;">${title}</h1>
      ${bodyHtml}
    </div>
    <div style="padding:16px 26px;border-top:1px solid rgba(20,21,20,0.08);font-size:11px;color:#787670;">
      Skill-Twin 2.0 · Career Intelligence, Practice Arena & Agentic AI
    </div>
  </div>
</body>
</html>`;
}

export async function sendPlatformEmail(params: {
  userId?: string;
  toEmail: string;
  category: EmailCategory;
  subject: string;
  text: string;
  html: string;
}): Promise<{ status: 'sent' | 'logged_preview' | 'failed'; messageId?: string }> {
  const previewText = params.text.replace(/\s+/g, ' ').trim().slice(0, 350);

  // 1. Prefer HTTPS Email APIs (port 443 works on Railway Free/Hobby where SMTP ports are blocked)
  if (env.RESEND_API_KEY || env.BREVO_API_KEY) {
    try {
      const apiRes = env.RESEND_API_KEY ? await sendViaResend(params) : await sendViaBrevo(params);
      if (apiRes.ok) {
        await EmailLog.create({
          userId: params.userId,
          toEmail: params.toEmail,
          category: params.category,
          subject: params.subject,
          previewText,
          status: 'sent',
          providerMessageId: apiRes.id || '',
        });
        return { status: 'sent', messageId: apiRes.id };
      }
      throw new Error(apiRes.error || 'Email API rejected request');
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'HTTPS email delivery failed';
      console.error(`❌ [HTTPS Email Failed] To: ${params.toEmail}:`, errMsg);
      await EmailLog.create({
        userId: params.userId,
        toEmail: params.toEmail,
        category: params.category,
        subject: params.subject,
        previewText,
        status: 'failed',
        errorMessage: errMsg.slice(0, 300),
      });
      return { status: 'failed' };
    }
  }

  // 2. Fallback to Nodemailer SMTP (local dev, Render, AWS, Railway Pro)
  const transporter = getTransporter();

  if (!transporter) {
    console.log(`📧 [Email Preview · ${params.category}] To: ${params.toEmail} | ${params.subject}\n   ${previewText}`);
    await EmailLog.create({
      userId: params.userId,
      toEmail: params.toEmail,
      category: params.category,
      subject: params.subject,
      previewText,
      status: 'logged_preview',
      providerMessageId: `preview-${crypto.randomBytes(4).toString('hex')}`,
    });
    return { status: 'logged_preview' };
  }

  try {
    const info = await transporter.sendMail({
      from: env.SMTP_FROM || `Skill-Twin <${env.SMTP_USER}>`,
      to: params.toEmail,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    await EmailLog.create({
      userId: params.userId,
      toEmail: params.toEmail,
      category: params.category,
      subject: params.subject,
      previewText,
      status: 'sent',
      providerMessageId: info.messageId || '',
    });
    return { status: 'sent', messageId: info.messageId };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'SMTP delivery failed';
    console.error(`❌ [Email Failed] To: ${params.toEmail}:`, errMsg);
    await EmailLog.create({
      userId: params.userId,
      toEmail: params.toEmail,
      category: params.category,
      subject: params.subject,
      previewText,
      status: 'failed',
      errorMessage: errMsg.slice(0, 300),
    });
    return { status: 'failed' };
  }
}

export async function issueAndSendOtp(params: {
  email: string;
  purpose: OtpPurpose;
  userId?: string;
  userName?: string;
}): Promise<{ status: 'sent' | 'logged_preview' | 'failed'; devOtpPreview?: string }> {
  const email = params.email.trim().toLowerCase();
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = hashToken(`${params.purpose}:${email}:${code}`);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  // Invalidate prior active OTPs for the same email & purpose
  await OtpCode.updateMany(
    { email, purpose: params.purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } }
  );

  await OtpCode.create({
    email,
    purpose: params.purpose,
    codeHash,
    expiresAt,
  });

  const labelMap: Record<OtpPurpose, { badge: string; title: string; subject: string; intro: string }> = {
    verify_email: {
      badge: 'Email Verification',
      title: 'Verify your Skill-Twin email',
      subject: `Your Skill-Twin verification code: ${code}`,
      intro: 'Use the 6-digit verification code below to confirm your email address and unlock skill-matched job alerts.',
    },
    login_otp: {
      badge: 'One-Time Sign In',
      title: 'Your Skill-Twin sign-in code',
      subject: `Skill-Twin sign-in OTP: ${code}`,
      intro: 'Enter this one-time passcode to sign in securely to your Skill-Twin workspace.',
    },
    forgot_password: {
      badge: 'Password Reset',
      title: 'Reset your Skill-Twin password',
      subject: `Skill-Twin password reset code: ${code}`,
      intro: 'We received a request to reset your password. Enter this 6-digit code to choose a new password.',
    },
  };

  const meta = labelMap[params.purpose];
  const greeting = params.userName ? `Hi ${params.userName},` : 'Hello,';
  const text = `${greeting}\n\n${meta.intro}\n\nOTP Code: ${code}\nExpires in 10 minutes.\n\nIf you did not request this, you can safely ignore this email.`;
  const html = wrapEmailLayout(
    meta.title,
    meta.badge,
    `<p style="font-size:14px;line-height:1.6;color:#52514d;">${greeting}<br/><br/>${meta.intro}</p>
     <div style="margin:22px 0;padding:18px;border-radius:14px;background:#e4ebe2;text-align:center;">
       <div style="font-size:30px;font-weight:700;letter-spacing:8px;font-family:monospace;color:#141514;">${code}</div>
       <div style="margin-top:6px;font-size:11px;color:#52514d;">Valid for 10 minutes</div>
     </div>
     <p style="font-size:12px;color:#787670;">If you did not request this code, ignore this message—your account stays safe.</p>`
  );

  const delivery = await sendPlatformEmail({
    userId: params.userId,
    toEmail: email,
    category: params.purpose === 'forgot_password' ? 'forgot_password' : 'otp',
    subject: meta.subject,
    text,
    html,
  });

  const allowLocalPreview =
    env.NODE_ENV === 'test' ||
    (env.NODE_ENV === 'development' && env.SERVE_CLIENT !== 'true' && delivery.status === 'logged_preview');

  return {
    status: delivery.status,
    devOtpPreview: allowLocalPreview ? code : undefined,
  };
}

export async function verifyOtpCode(params: {
  email: string;
  purpose: OtpPurpose;
  code: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const email = params.email.trim().toLowerCase();
  const doc = await OtpCode.findOne({
    email,
    purpose: params.purpose,
    consumedAt: null,
  }).sort({ createdAt: -1 });

  if (!doc) return { ok: false, reason: 'No active OTP found. Request a new code.' };
  if (doc.expiresAt.getTime() < Date.now()) {
    doc.consumedAt = new Date();
    await doc.save();
    return { ok: false, reason: 'OTP has expired. Request a new code.' };
  }
  if (doc.attempts >= 5) {
    doc.consumedAt = new Date();
    await doc.save();
    return { ok: false, reason: 'Too many invalid attempts. Request a new code.' };
  }

  const expectedHash = hashToken(`${params.purpose}:${email}:${params.code.trim()}`);
  if (expectedHash !== doc.codeHash) {
    doc.attempts += 1;
    await doc.save();
    return { ok: false, reason: 'Invalid verification code.' };
  }

  doc.consumedAt = new Date();
  await doc.save();
  return { ok: true };
}

export function renderJobsDigestHtml(params: {
  userName: string;
  targetRole: string;
  matchedJobs: Array<{
    title: string;
    company: string;
    location: string;
    salaryRange: string;
    url: string;
    matchedSkills: string[];
    matchPct: number;
  }>;
}): { subject: string; text: string; html: string } {
  const { userName, targetRole, matchedJobs } = params;
  const subject = `${matchedJobs.length} new ${targetRole} job match${matchedJobs.length > 1 ? 'es' : ''} for your Skill-Twin`;

  const textLines = matchedJobs.map(
    (j, idx) =>
      `${idx + 1}. ${j.title} @ ${j.company} (${j.location}${j.salaryRange ? ` · ${j.salaryRange}` : ''}) — ${j.matchPct}% skill match [${j.matchedSkills.join(', ')}] -> ${j.url}`
  );
  const text = `Hi ${userName},\n\nHere are the latest job listings matched to your Skill-Twin (${targetRole}):\n\n${textLines.join('\n')}\n\nExplore more inside Skill-Twin Market Pulse.`;

  const cardsHtml = matchedJobs
    .map(
      (j) => `
      <div style="padding:14px 16px;margin-bottom:12px;border:1px solid rgba(20,21,20,0.1);border-radius:14px;background:#f9f8f5;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:14px;color:#141514;">${j.title}</strong>
          <span style="font-size:11px;font-family:monospace;padding:3px 8px;border-radius:999px;background:#e4ebe2;color:#3d5a3c;">${j.matchPct}% match</span>
        </div>
        <div style="font-size:12px;color:#52514d;margin-top:4px;">${j.company} · ${j.location}${j.salaryRange ? ` · ${j.salaryRange}` : ''}</div>
        <div style="margin-top:8px;font-size:11px;color:#3d5a3c;font-family:monospace;">Matched skills: ${j.matchedSkills.join(', ')}</div>
        <div style="margin-top:10px;"><a href="${j.url}" style="font-size:12px;font-weight:600;color:#141514;text-decoration:underline;">View job listing →</a></div>
      </div>`
    )
    .join('');

  const html = wrapEmailLayout(
    `Latest jobs matched to your skills`,
    'Skill-Matched Jobs',
    `<p style="font-size:13px;color:#52514d;line-height:1.6;">Hi ${userName}, based on your <strong>${targetRole}</strong> profile and verified skills, here are today’s best new openings:</p>
     <div style="margin-top:16px;">${cardsHtml}</div>`
  );

  return { subject, text, html };
}

export function renderSystemUpdateHtml(params: {
  userName: string;
  headline: string;
  message: string;
  ctaUrl?: string;
}): { subject: string; text: string; html: string } {
  const subject = `[Skill-Twin Update] ${params.headline}`;
  const text = `Hi ${params.userName},\n\n${params.headline}\n\n${params.message}${params.ctaUrl ? `\n\nOpen: ${params.ctaUrl}` : ''}`;
  const html = wrapEmailLayout(
    params.headline,
    'System Update',
    `<p style="font-size:14px;color:#52514d;line-height:1.6;">Hi ${params.userName},</p>
     <p style="font-size:14px;color:#141514;line-height:1.65;white-space:pre-line;">${params.message}</p>
     ${
       params.ctaUrl
         ? `<div style="margin-top:20px;"><a href="${params.ctaUrl}" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#141514;color:#f4f3ef;font-size:12px;font-weight:600;text-decoration:none;">Open Skill-Twin →</a></div>`
         : ''
     }`
  );
  return { subject, text, html };
}
