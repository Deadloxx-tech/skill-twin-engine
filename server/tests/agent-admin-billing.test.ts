import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { closeRedis, initRedis } from '../src/config/redis.js';
import { AgentWorkflowRun } from '../src/models/AgentWorkflowRun.js';
import { ContactMessage } from '../src/models/ContactMessage.js';
import { EmailLog } from '../src/models/EmailLog.js';
import { InterviewCampaign } from '../src/models/InterviewCampaign.js';
import { MarketJob } from '../src/models/MarketJob.js';
import { OtpCode } from '../src/models/OtpCode.js';
import { Payment } from '../src/models/Payment.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';

let server: http.Server;
let baseUrl = '';
const regularEmail = `agent_member_${Date.now()}@example.com`;
const adminEmail = `agent_admin_${Date.now()}@example.com`;
let memberToken = '';
let adminToken = '';
let createdTicketCode = '';
let createdPaymentId = '';
let createdJobId = '';
let createdCampaignId = '';

describe('Skill-Twin Agentic AI, Public, Billing & Admin Integration Suite', () => {
  before(async () => {
    await connectDB();
    await initRedis();
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
        resolve();
      });
    });
  });

  after(async () => {
    const users = await User.find({ email: { $in: [regularEmail, adminEmail] } }).select('_id');
    const userIds = users.map((u) => u._id);
    if (userIds.length > 0) {
      await Promise.all([
        AgentWorkflowRun.deleteMany({ userId: { $in: userIds } }),
        Payment.deleteMany({ userId: { $in: userIds } }),
        RefreshToken.deleteMany({ userId: { $in: userIds } }),
        EmailLog.deleteMany({ toEmail: { $in: [regularEmail, adminEmail] } }),
        OtpCode.deleteMany({ email: { $in: [regularEmail, adminEmail] } }),
        User.deleteMany({ _id: { $in: userIds } }),
      ]);
    }
    if (createdTicketCode) {
      await ContactMessage.deleteOne({ ticketCode: createdTicketCode });
    }
    if (createdJobId) {
      await MarketJob.deleteOne({ _id: createdJobId });
    }
    if (createdCampaignId) {
      await InterviewCampaign.deleteOne({ _id: createdCampaignId });
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeRedis();
    await disconnectDB();
  });

  it('GET /public/stats and POST /public/contact create a persisted ticket', async () => {
    const statsRes = await fetch(`${baseUrl}/public/stats`);
    assert.equal(statsRes.status, 200);
    const stats = (await statsRes.json()) as { rolesCount: number; challengesCount: number };
    assert.equal(typeof stats.rolesCount, 'number');

    const contactRes = await fetch(`${baseUrl}/public/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Integration Tester',
        email: regularEmail,
        category: 'support',
        subject: 'Testing automated ticket creation',
        message: 'Verifying that the public contact endpoint stores support tickets in MongoDB.',
      }),
    });
    assert.equal(contactRes.status, 201);
    const contactBody = (await contactRes.json()) as { ok: boolean; ticket: { ticketCode: string } };
    assert.equal(contactBody.ok, true);
    assert.ok(contactBody.ticket.ticketCode.startsWith('ST-'));
    createdTicketCode = contactBody.ticket.ticketCode;
  });

  it('Registers member & admin, runs Anthropic-pattern Agentic workflow, and executes Billing checkout', async () => {
    const regMember = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Agent Member',
        email: regularEmail,
        password: 'MemberPass#2026',
        targetRole: 'Backend Engineer',
      }),
    });
    assert.equal(regMember.status, 201);
    const memberData = (await regMember.json()) as { accessToken: string };
    memberToken = memberData.accessToken;

    // Blueprints
    const bpRes = await fetch(`${baseUrl}/agent/blueprints`);
    assert.equal(bpRes.status, 200);
    const bpBody = (await bpRes.json()) as { blueprints: unknown[] };
    assert.ok(bpBody.blueprints.length >= 4);

    // Run Agentic Orchestrator Workflow
    const runRes = await fetch(`${baseUrl}/agent/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberToken}`,
      },
      body: JSON.stringify({
        goal: 'Audit my backend gaps and design a weekly AI work automation pipeline.',
        pattern: 'orchestrator-workers',
      }),
    });
    assert.equal(runRes.status, 201);
    const runBody = (await runRes.json()) as {
      run: { steps: unknown[]; evaluation: { overallScore: number }; finalOutput: string };
    };
    assert.ok(runBody.run.steps.length >= 5);
    assert.ok(runBody.run.evaluation.overallScore >= 60);
    assert.ok(runBody.run.finalOutput.length > 40);

    // Checkout Pro plan
    const plansRes = await fetch(`${baseUrl}/billing/plans`);
    assert.equal(plansRes.status, 200);

    const checkoutRes = await fetch(`${baseUrl}/billing/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberToken}`,
      },
      body: JSON.stringify({ plan: 'pro', billingCycle: 'monthly', provider: 'stripe-sim' }),
    });
    assert.equal(checkoutRes.status, 201);
    const checkoutData = (await checkoutRes.json()) as {
      ok: boolean;
      payment: { _id: string; status: string };
      subscription: { plan: string };
    };
    assert.equal(checkoutData.ok, true);
    assert.equal(checkoutData.subscription.plan, 'pro');
    assert.equal(checkoutData.payment.status, 'paid');
    createdPaymentId = checkoutData.payment._id;
  });

  it('Enforces RBAC 403 for non-admin and allows Admin overview, payments & refund', async () => {
    // Non-admin blocked
    const forbiddenRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.equal(forbiddenRes.status, 403);

    // Register admin candidate & promote in DB (no public privilege escalation route)
    const regAdmin = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Test Admin',
        email: adminEmail,
        password: 'AdminPass#2026',
      }),
    });
    assert.equal(regAdmin.status, 201);
    await User.updateOne({ email: adminEmail }, { $set: { role: 'admin' } });

    const loginAdmin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: 'AdminPass#2026' }),
    });
    assert.equal(loginAdmin.status, 200);
    const adminAuth = (await loginAdmin.json()) as { accessToken: string };
    adminToken = adminAuth.accessToken;

    // Admin overview
    const ovRes = await fetch(`${baseUrl}/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(ovRes.status, 200);
    const ovBody = (await ovRes.json()) as { kpis: { totalUsers: number; totalRevenueUsd: number } };
    assert.ok(ovBody.kpis.totalUsers >= 2);
    assert.ok(ovBody.kpis.totalRevenueUsd >= 14);

    // Admin refunds the member payment
    const refundRes = await fetch(`${baseUrl}/admin/payments/${createdPaymentId}/refund`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(refundRes.status, 200);
    const refundBody = (await refundRes.json()) as { payment: { status: string } };
    assert.equal(refundBody.payment.status, 'refunded');

    // Admin Weekly / Monthly / Yearly Reports
    for (const granularity of ['weekly', 'monthly', 'yearly']) {
      const repRes = await fetch(`${baseUrl}/admin/reports?granularity=${granularity}`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(repRes.status, 200);
      const repData = (await repRes.json()) as { granularity: string; series: unknown[] };
      assert.equal(repData.granularity, granularity);
      assert.ok(repData.series.length >= 4);
    }

    // Admin Job Posting + Automated Tasks + Interview Campaigns
    const jobRes = await fetch(`${baseUrl}/admin/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Test Distributed Systems Architect',
        roleSlug: 'backend-engineer',
        company: 'Skill-Twin Test Corp',
        location: 'Remote',
        salaryRange: '$140k - $180k',
        descriptionSnippet: 'Architect high-throughput cluster services with Redis and MongoDB.',
        requiredSkills: ['TypeScript', 'Redis', 'MongoDB'],
      }),
    });
    assert.equal(jobRes.status, 201);
    const jobBody = (await jobRes.json()) as { job: { _id: string } };
    createdJobId = jobBody.job._id;

    const tasksRes = await fetch(`${baseUrl}/admin/tasks`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(tasksRes.status, 200);
    const tasksData = (await tasksRes.json()) as { tasks: Array<{ key: string }> };
    assert.ok(tasksData.tasks.length >= 4);

    const campRes = await fetch(`${baseUrl}/admin/interview-campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Test Automated Backend Screen',
        track: 'system-design',
        targetRole: 'Backend Engineer',
        difficulty: 'Hard',
        durationMinutes: 40,
        openingPrompt: 'Explain how you would scale WebSockets using Redis Pub/Sub across cluster workers.',
        evaluationCriteria: ['Redis Pub/Sub', 'Backpressure'],
      }),
    });
    assert.equal(campRes.status, 201);
    const campBody = (await campRes.json()) as { campaign: { _id: string } };
    createdCampaignId = campBody.campaign._id;
  });

  it('Handles Nodemailer OTP verification, forgot-password reset, skill-matched job digests & admin system updates', async () => {
    // 1. Send email verification OTP and verify
    const otpSend = await fetch(`${baseUrl}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: regularEmail, purpose: 'verify_email' }),
    });
    assert.equal(otpSend.status, 200);
    const otpSendBody = (await otpSend.json()) as { ok: boolean; devOtpPreview?: string };
    assert.equal(otpSendBody.ok, true);
    assert.ok(otpSendBody.devOtpPreview && /^\d{6}$/.test(otpSendBody.devOtpPreview));

    const verifyRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: regularEmail, code: otpSendBody.devOtpPreview }),
    });
    assert.equal(verifyRes.status, 200);
    const verifyBody = (await verifyRes.json()) as { ok: boolean; user: { emailVerified: boolean } };
    assert.equal(verifyBody.user.emailVerified, true);

    // 2. Forgot password OTP + Reset password + Login with new password
    const forgotRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: regularEmail }),
    });
    assert.equal(forgotRes.status, 200);
    const forgotBody = (await forgotRes.json()) as { devOtpPreview?: string };
    assert.ok(forgotBody.devOtpPreview);

    const resetRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: regularEmail,
        code: forgotBody.devOtpPreview,
        newPassword: 'ResetPass#2026',
      }),
    });
    assert.equal(resetRes.status, 200);

    const reloginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: regularEmail, password: 'ResetPass#2026' }),
    });
    assert.equal(reloginRes.status, 200);
    const reloginBody = (await reloginRes.json()) as { accessToken: string };
    memberToken = reloginBody.accessToken;

    // 3. User triggers personalized skill-matched job digest
    const digestRes = await fetch(`${baseUrl}/auth/send-job-digest-me`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.equal(digestRes.status, 200);
    const digestBody = (await digestRes.json()) as { ok: boolean; sent: boolean; matchedCount: number };
    assert.equal(digestBody.ok, true);
    assert.ok(digestBody.matchedCount >= 1);

    // 4. Admin sends system update & inspects EmailLogs
    const sysRes = await fetch(`${baseUrl}/admin/emails/system-update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        headline: 'Nodemailer System & Job Alert Launch',
        message: 'Skill-Twin now emails OTP codes, password resets, and skill-matched jobs.',
        audience: 'all_opted_in',
      }),
    });
    assert.equal(sysRes.status, 200);

    const logsRes = await fetch(`${baseUrl}/admin/emails/logs`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(logsRes.status, 200);
    const logsData = (await logsRes.json()) as { logs: Array<{ category: string }> };
    assert.ok(logsData.logs.length >= 2);
  });
});
