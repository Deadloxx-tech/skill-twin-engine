import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { closeRedis, initRedis } from '../src/config/redis.js';
import { Analysis } from '../src/models/Analysis.js';
import { InterviewSession } from '../src/models/InterviewSession.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { Resume } from '../src/models/Resume.js';
import { Submission } from '../src/models/Submission.js';
import { User } from '../src/models/User.js';

let server: http.Server;
let baseUrl = '';
const testEmail = `e2e_user_${Date.now()}@example.com`;
let accessToken = '';
let refreshCookie = '';
let createdAnalysisId = '';
let roadmapItemId = '';
let interviewId = '';

describe('Skill-Twin 2.0 Exhaustive All-Routes Verification', () => {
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
    const user = await User.findOne({ email: testEmail }).select('_id');
    if (user) {
      await Promise.all([
        Analysis.deleteMany({ userId: user._id }),
        RefreshToken.deleteMany({ userId: user._id }),
        Resume.deleteMany({ userId: user._id }),
        Submission.deleteMany({ userId: user._id }),
        InterviewSession.deleteMany({ userId: user._id }),
        User.deleteOne({ _id: user._id }),
      ]);
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeRedis();
    await disconnectDB();
  });

  it('GET /health returns 200 ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, true);
  });

  it('Auth lifecycle: register -> login -> me -> refresh', async () => {
    const reg = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'E2E Candidate',
        email: testEmail,
        password: 'SkillTwin2026',
        targetRole: 'Full Stack Engineer',
        weeklyHours: 12,
      }),
    });
    assert.equal(reg.status, 201);
    const regBody = (await reg.json()) as { accessToken: string; user: { email: string } };
    assert.equal(regBody.user.email, testEmail);
    accessToken = regBody.accessToken;

    const login = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: testEmail, password: 'SkillTwin2026' }),
    });
    assert.equal(login.status, 200);
    const loginBody = (await login.json()) as { accessToken: string };
    accessToken = loginBody.accessToken;
    refreshCookie = (login.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(refreshCookie.startsWith('st_refresh='));

    const me = await fetch(`${baseUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(me.status, 200);

    const ref = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: refreshCookie },
    });
    assert.equal(ref.status, 200);
    const refBody = (await ref.json()) as { accessToken: string };
    accessToken = refBody.accessToken;
    refreshCookie = (ref.headers.get('set-cookie') || '').split(';')[0];
  });

  it('Studio routes: roles, overview, profile, resume upload, analysis CRUD & roadmap toggle', async () => {
    const rolesRes = await fetch(`${baseUrl}/studio/roles?q=engineer`);
    assert.equal(rolesRes.status, 200);
    const rolesBody = (await rolesRes.json()) as { roles: unknown[] };
    assert.ok(rolesBody.roles.length > 0);

    const overviewRes = await fetch(`${baseUrl}/studio/overview`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(overviewRes.status, 200);

    const profileRes = await fetch(`${baseUrl}/studio/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        fullName: 'E2E Candidate Updated',
        headline: 'Building resilient TypeScript backends',
        targetRole: 'Backend Engineer',
        weeklyHours: 14,
        cgpa: 8.6,
        githubUsername: '',
        linkedinUrl: '',
        manualSkills: ['TypeScript', 'Node.js', 'MongoDB'],
      }),
    });
    assert.equal(profileRes.status, 200);

    // Upload TXT resume via FormData
    const form = new FormData();
    form.append(
      'resume',
      new Blob(['Experienced engineer skilled in Python, SQL, React, Docker, Redis, and REST APIs.'], {
        type: 'text/plain',
      }),
      'resume.txt'
    );
    const uploadRes = await fetch(`${baseUrl}/studio/resumes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    });
    assert.equal(uploadRes.status, 201);
    const uploadBody = (await uploadRes.json()) as { resume: { id: string; extractedSkills: string[] } };
    assert.ok(uploadBody.resume.extractedSkills.includes('Docker'));

    const resumesList = await fetch(`${baseUrl}/studio/resumes`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(resumesList.status, 200);

    // Create Role Analysis + JD Analysis
    const analysisRes = await fetch(`${baseUrl}/studio/analyses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        targetRole: 'Backend Engineer',
        mode: 'role',
        extraSkills: ['Git'],
        resumeId: uploadBody.resume.id,
      }),
    });
    assert.equal(analysisRes.status, 201);
    const analysisBody = (await analysisRes.json()) as {
      analysis: { _id: string; roadmap: Array<{ id: string }> };
    };
    createdAnalysisId = analysisBody.analysis._id;
    roadmapItemId = analysisBody.analysis.roadmap[0]?.id || '';

    const jdRes = await fetch(`${baseUrl}/studio/analyses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        targetRole: 'Platform Engineer',
        mode: 'jd',
        jobDescription:
          'We need a Platform Engineer proficient in Kubernetes, Terraform, AWS, Docker, Go, Redis, and PostgreSQL.',
      }),
    });
    assert.equal(jdRes.status, 201);

    const listRes = await fetch(`${baseUrl}/studio/analyses?limit=10`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(listRes.status, 200);

    const getRes = await fetch(`${baseUrl}/studio/analyses/${createdAnalysisId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(getRes.status, 200);

    if (roadmapItemId) {
      const toggleRes = await fetch(`${baseUrl}/studio/analyses/${createdAnalysisId}/roadmap/${roadmapItemId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ completed: true }),
      });
      assert.equal(toggleRes.status, 200);
    }

    const delRes = await fetch(`${baseUrl}/studio/analyses/${createdAnalysisId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(delRes.status, 200);
  });

  it('Market routes: pulse and sync', async () => {
    const pulse = await fetch(`${baseUrl}/market/pulse`);
    assert.equal(pulse.status, 200);

    const sync = await fetch(`${baseUrl}/market/sync`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(sync.status, 200);
  });

  it('Arena routes: overview, all 10 domains, challenge detail, Koda, and mock interviews', async () => {
    const overview = await fetch(`${baseUrl}/arena/overview`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(overview.status, 200);
    const overviewBody = (await overview.json()) as { domains: Array<{ slug: string; totalChallenges: number }> };
    assert.equal(overviewBody.domains.length, 10);
    for (const d of overviewBody.domains) {
      assert.ok(d.totalChallenges >= 1, `Expected seeded challenges for domain ${d.slug}`);
      const domRes = await fetch(`${baseUrl}/arena/domains/${d.slug}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      assert.equal(domRes.status, 200);
    }

    const chRes = await fetch(`${baseUrl}/arena/challenges/sql-high-scoring-students`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(chRes.status, 200);

    const kodaRes = await fetch(`${baseUrl}/arena/challenges/sql-high-scoring-students/koda`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ mode: 'complexity', language: 'sql', code: 'SELECT name FROM STUDENTS;' }),
    });
    assert.equal(kodaRes.status, 200);

    const intStart = await fetch(`${baseUrl}/arena/interviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ track: 'system-design', targetRole: 'Backend Engineer' }),
    });
    assert.equal(intStart.status, 201);
    const intBody = (await intStart.json()) as { session: { _id: string } };
    interviewId = intBody.session._id;

    const intReply = await fetch(`${baseUrl}/arena/interviews/${interviewId}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        answer: 'I would use Redis sorted sets for trending skills, MongoDB compound indexes, and Socket.IO Redis Pub/Sub.',
        finish: true,
      }),
    });
    assert.equal(intReply.status, 200);
    const replyBody = (await intReply.json()) as { session: { status: string; overallScore: number } };
    assert.equal(replyBody.session.status, 'completed');
    assert.ok(replyBody.session.overallScore > 0);

    const intList = await fetch(`${baseUrl}/arena/interviews`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    assert.equal(intList.status, 200);

    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: refreshCookie },
    });
    assert.equal(logoutRes.status, 200);
  });
});
