import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { closeRedis, initRedis } from '../src/config/redis.js';
import { Analysis } from '../src/models/Analysis.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { Submission } from '../src/models/Submission.js';
import { User } from '../src/models/User.js';

let server: http.Server;
let baseUrl = '';

const emailA = `sec_test_a_${Date.now()}@example.com`;
const emailB = `sec_test_b_${Date.now()}@example.com`;
let tokenA = '';
let tokenB = '';
let cookieA = '';
let analysisAId = '';

describe('Skill-Twin 2.0 Security, Auth & Arena Sandbox Suite', () => {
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
    const users = await User.find({ email: { $in: [emailA, emailB] } }).select('_id');
    const userIds = users.map((u) => u._id);
    await Promise.all([
      Analysis.deleteMany({ userId: { $in: userIds } }),
      RefreshToken.deleteMany({ userId: { $in: userIds } }),
      Submission.deleteMany({ userId: { $in: userIds } }),
      User.deleteMany({ _id: { $in: userIds } }),
    ]);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeRedis();
    await disconnectDB();
  });

  it('rejects weak password registration via Zod validation', async () => {
    const res = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'Test Weak', email: emailA, password: 'weak' }),
    });
    assert.equal(res.status, 400);
  });

  it('registers User A and User B with Argon2id and HttpOnly refresh cookies', async () => {
    const resA = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'User Alpha', email: emailA, password: 'StrongPass123' }),
    });
    assert.equal(resA.status, 201);
    const bodyA = (await resA.json()) as { accessToken: string };
    tokenA = bodyA.accessToken;
    cookieA = resA.headers.get('set-cookie') || '';
    assert.ok(tokenA.length > 20);
    assert.ok(cookieA.includes('st_refresh='));
    assert.ok(cookieA.toLowerCase().includes('httponly'));

    const resB = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: 'User Beta', email: emailB, password: 'StrongPass123' }),
    });
    assert.equal(resB.status, 201);
    const bodyB = (await resB.json()) as { accessToken: string };
    tokenB = bodyB.accessToken;
  });

  it('creates an analysis for User A and blocks User B (IDOR prevention)', async () => {
    const createRes = await fetch(`${baseUrl}/studio/analyses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        targetRole: 'Backend Engineer',
        mode: 'role',
        extraSkills: ['Node.js', 'SQL', 'Docker'],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { analysis: { _id: string; matchScore: number } };
    analysisAId = created.analysis._id;
    assert.ok(created.analysis.matchScore > 0);

    const idorRead = await fetch(`${baseUrl}/studio/analyses/${analysisAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(idorRead.status, 403);

    const idorDelete = await fetch(`${baseUrl}/studio/analyses/${analysisAId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert.equal(idorDelete.status, 403);
  });

  it('rotates refresh tokens and revokes family on token reuse attack', async () => {
    const rawCookie = cookieA.split(';')[0];
    const refresh1 = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: rawCookie },
    });
    assert.equal(refresh1.status, 200);

    // Replay the old cookie (reuse detection must trigger 401 TOKEN_REUSE_DETECTED)
    const replay = await fetch(`${baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: rawCookie },
    });
    assert.equal(replay.status, 401);
    const replayBody = (await replay.json()) as { error: { code: string } };
    assert.equal(replayBody.error.code, 'TOKEN_REUSE_DETECTED');
  });

  it('blocks destructive SQL in Arena sandbox and passes valid SQL challenge', async () => {
    const blocked = await fetch(`${baseUrl}/arena/challenges/sql-high-scoring-students/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ language: 'sql', code: 'DROP TABLE STUDENTS;', mode: 'run' }),
    });
    assert.equal(blocked.status, 200);
    const blockedBody = (await blocked.json()) as { status: string };
    assert.equal(blockedBody.status, 'error');

    const passed = await fetch(`${baseUrl}/arena/challenges/sql-high-scoring-students/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        language: 'sql',
        code: 'SELECT name FROM STUDENTS WHERE marks > 75 ORDER BY SUBSTR(name, -3), id ASC;',
        mode: 'submit',
      }),
    });
    assert.equal(passed.status, 200);
    const passedBody = (await passed.json()) as { status: string; newlySolved: boolean; earnedScore: number };
    assert.equal(passedBody.status, 'passed');
    assert.equal(passedBody.newlySolved, true);
    assert.equal(passedBody.earnedScore, 15);
  });

  it('executes JavaScript challenge safely in isolated VM sandbox', async () => {
    const res = await fetch(`${baseUrl}/arena/challenges/js-two-sum-indices/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        language: 'javascript',
        code: 'function solve(nums, target){ const m=new Map(); for(let i=0;i<nums.length;i++){ const d=target-nums[i]; if(m.has(d)) return [m.get(d),i]; m.set(nums[i],i);} }',
        mode: 'submit',
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string; testResults: Array<{ passed: boolean }> };
    assert.equal(body.status, 'passed');
    assert.ok(body.testResults.every((t) => t.passed));
  });

  it('returns Koda AI assistant guidance and live market pulse data', async () => {
    const kodaRes = await fetch(`${baseUrl}/arena/challenges/sql-high-scoring-students/koda`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        mode: 'hint',
        language: 'sql',
        code: 'SELECT name FROM STUDENTS;',
      }),
    });
    assert.equal(kodaRes.status, 200);
    const kodaBody = (await kodaRes.json()) as { reply: string };
    assert.ok(kodaBody.reply.length > 10);

    const marketRes = await fetch(`${baseUrl}/market/pulse`);
    assert.equal(marketRes.status, 200);
    const marketBody = (await marketRes.json()) as { trendingSkills: unknown[]; jobs: unknown[] };
    assert.ok(Array.isArray(marketBody.trendingSkills));
    assert.ok(Array.isArray(marketBody.jobs));
  });
});
