import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import express from 'express';
import { createApiRouter } from './api.ts';
import { resolveSessionSecret } from './auth.ts';
import { ScribeMatchDatabase } from './db.ts';

let db: ScribeMatchDatabase;
let server: ReturnType<express.Express['listen']>;
let baseUrl: string;
const secret = resolveSessionSecret();

before(async () => {
  db = new ScribeMatchDatabase(':memory:');
  const app = express();
  app.use('/api', createApiRouter(db, secret));
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  db.close();
});

async function getToken(profileId: string): Promise<string> {
  const res = await fetch(`${baseUrl}/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profileId }),
  });
  assert.equal(res.status, 200);
  const data = (await res.json()) as { token: string };
  return data.token;
}

test('backend enforces Bearer authentication and rejects tampered tokens with 401', async () => {
  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);

  const unauthSchedule = await fetch(`${baseUrl}/schedule?userId=vol-arjun&role=volunteer`);
  assert.equal(unauthSchedule.status, 401);

  const tampered = await fetch(`${baseUrl}/schedule?userId=vol-arjun&role=volunteer`, {
    headers: { Authorization: 'Bearer fake.invalid.token' },
  });
  assert.equal(tampered.status, 401);
});

test('backend enforces US-7 cross-user access isolation (403 Forbidden)', async () => {
  db.reset();
  const priyaToken = await getToken('vol-priya');

  const otherSchedule = await fetch(`${baseUrl}/schedule?userId=vol-arjun&role=volunteer`, {
    headers: { Authorization: `Bearer ${priyaToken}` },
  });
  assert.equal(otherSchedule.status, 403);

  const otherAvail = await fetch(`${baseUrl}/availability?volunteerId=vol-arjun`, {
    headers: { Authorization: `Bearer ${priyaToken}` },
  });
  assert.equal(otherAvail.status, 403);

  const otherAlerts = await fetch(`${baseUrl}/alerts?userId=vol-arjun`, {
    headers: { Authorization: `Bearer ${priyaToken}` },
  });
  assert.equal(otherAlerts.status, 403);

  const otherVerify = await fetch(`${baseUrl}/coordinator/volunteers/vol-karthik/verification`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${priyaToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ verified: true }),
  });
  assert.equal(otherVerify.status, 403);
});

test('backend prevents concurrent double-booking on overlapping slots with 409 Conflict', async () => {
  db.reset();
  const stuToken = await getToken('stu-meera');
  const karthikToken = await getToken('vol-karthik');

  const future = new Date();
  future.setDate(future.getDate() + 18);
  const yyyy = future.getFullYear();
  const mm = String(future.getMonth() + 1).padStart(2, '0');
  const dd = String(future.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;

  // Create two overlapping requests for English in Bengaluru
  const r1Res = await fetch(`${baseUrl}/requests`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      exam_name: 'Concurrent Overlap A [Test]',
      subject: 'Physics',
      language: 'English',
      level: 'Class 12',
      date: dateStr,
      start_time: '10:00',
      end_time: '12:00',
      venue_name: 'Centre A',
      venue_city: 'Bengaluru',
      notes: '',
      eligibility_note: '',
      guardian_managed: true,
    }),
  });
  const r2Res = await fetch(`${baseUrl}/requests`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${stuToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      exam_name: 'Concurrent Overlap B [Test]',
      subject: 'Chemistry',
      language: 'English',
      level: 'Class 12',
      date: dateStr,
      start_time: '11:00',
      end_time: '13:00',
      venue_name: 'Centre B',
      venue_city: 'Bengaluru',
      notes: '',
      eligibility_note: '',
      guardian_managed: true,
    }),
  });
  assert.equal(r1Res.status, 201);
  assert.equal(r2Res.status, 201);
  const r1 = (await r1Res.json()) as { id: string };
  const r2 = (await r2Res.json()) as { id: string };

  // Karthik claims both open requests while neither is accepted yet
  const c1Res = await fetch(`${baseUrl}/requests/${r1.id}/claims`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${karthikToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ eligibilityConfirmed: true }),
  });
  const c2Res = await fetch(`${baseUrl}/requests/${r2.id}/claims`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${karthikToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ eligibilityConfirmed: true }),
  });
  assert.equal(c1Res.status, 201);
  assert.equal(c2Res.status, 201);
  const c1 = (await c1Res.json()) as { id: string };
  const c2 = (await c2Res.json()) as { id: string };

  // Student tries accepting both overlapping claims concurrently
  const [acc1, acc2] = await Promise.all([
    fetch(`${baseUrl}/claims/${c1.id}/accept`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${stuToken}` },
    }),
    fetch(`${baseUrl}/claims/${c2.id}/accept`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${stuToken}` },
    }),
  ]);

  const statuses = [acc1.status, acc2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);
});

test('SQLite file persistence preserves created requests across database re-open', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scribematch-db-'));
  const filePath = path.join(tmpDir, 'test.sqlite');
  try {
    const db1 = new ScribeMatchDatabase(filePath);
    const created = db1.createRequest('stu-meera', {
      exam_name: 'Persisted Exam [Test]',
      subject: 'Mathematics',
      language: 'English',
      level: 'Class 12',
      date: '2026-12-28',
      start_time: '09:00',
      end_time: '12:00',
      venue_name: 'Persist Hall',
      venue_city: 'Bengaluru',
      notes: '',
      eligibility_note: '',
      guardian_managed: true,
    });
    db1.close();

    const db2 = new ScribeMatchDatabase(filePath);
    const detail = db2.getRequestDetail(created.id, 'stu-meera');
    assert.equal(detail.request.exam_name, 'Persisted Exam [Test]');
    db2.close();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('auth register, login, and recovery endpoints enforce security and safeguard rules', async () => {
  db.reset();

  // 1. Volunteer without adult confirmation is rejected
  const invalidVol = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'youngvol@test.org',
      password: 'StrongPassword123!',
      displayName: 'Young Volunteer',
      role: 'volunteer',
      city: 'Mumbai',
      phone: '+91 99999 11111',
      adultConfirmed: false,
    }),
  });
  assert.equal(invalidVol.status, 400);

  // 2. Minor student without guardian name is rejected
  const invalidStudent = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'minorstudent@test.org',
      password: 'StrongPassword123!',
      displayName: 'Minor Student',
      role: 'student',
      city: 'Delhi',
      phone: '+91 99999 22222',
      isMinorGuardian: true,
      guardianName: '',
    }),
  });
  assert.equal(invalidStudent.status, 400);

  // 3. Valid registration creates account and returns signed token
  const validReg = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'newstudent@test.org',
      password: 'StrongPassword123!',
      displayName: 'New Student',
      role: 'student',
      city: 'Mumbai',
      phone: '+91 99999 33333',
      languages: ['English', 'Hindi'],
    }),
  });
  assert.equal(validReg.status, 201);
  const regData = (await validReg.json()) as { token: string; profile: { id: string; email?: string } };
  assert.ok(regData.token);
  assert.equal(regData.token.split('.').length, 2);

  // 4. Login with registered credentials succeeds
  const loginSuccess = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'newstudent@test.org',
      password: 'StrongPassword123!',
    }),
  });
  assert.equal(loginSuccess.status, 200);
  const loginData = (await loginSuccess.json()) as { token: string };
  assert.ok(loginData.token);

  // 5. Login with wrong password returns 401
  const loginWrong = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'newstudent@test.org',
      password: 'WrongPassword!',
    }),
  });
  assert.equal(loginWrong.status, 401);

  // 6. Account recovery generates simulated reset token
  const recover = await fetch(`${baseUrl}/auth/recover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'newstudent@test.org' }),
  });
  assert.equal(recover.status, 200);
  const recoverData = (await recover.json()) as { recoveryToken?: string };
  assert.ok(recoverData.recoveryToken);
});

test('coordinator audit logs: isolation, recording on verification, and retrieval', async () => {
  db.reset();
  const coordToken = await getToken('coord-das');
  const studentToken = await getToken('stu-meera');

  // 1. Non-coordinator is rejected with 403 Forbidden
  const forbiddenLogs = await fetch(`${baseUrl}/coordinator/audit-logs`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(forbiddenLogs.status, 403);

  // 2. Coordinator can retrieve audit trail
  const initialLogs = await fetch(`${baseUrl}/coordinator/audit-logs`, {
    headers: { Authorization: `Bearer ${coordToken}` },
  });
  assert.equal(initialLogs.status, 200);
  const initialData = (await initialLogs.json()) as Array<{ id: string; action: string }>;
  assert.ok(initialData.length >= 1);

  // 3. Coordinator verifying a volunteer creates an audit record
  const verifyRes = await fetch(`${baseUrl}/coordinator/volunteers/vol-priya/verification`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${coordToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ verified: true }),
  });
  assert.equal(verifyRes.status, 200);

  const updatedLogs = await fetch(`${baseUrl}/coordinator/audit-logs`, {
    headers: { Authorization: `Bearer ${coordToken}` },
  });
  const updatedData = (await updatedLogs.json()) as Array<{ id: string; action: string; volunteer_id: string }>;
  const latestEntry = updatedData[0];
  assert.ok(latestEntry);
  assert.equal(latestEntry.action, 'verified');
  assert.equal(latestEntry.volunteer_id, 'vol-priya');
});

test('profile preferences update enforces ownership, validation, and privilege immutability', async () => {
  db.reset();
  const karthikToken = await getToken('vol-karthik');
  const priyaToken = await getToken('vol-priya');

  // Cross-user update rejected with 403
  const crossRes = await fetch(`${baseUrl}/profiles/vol-karthik/preferences`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${priyaToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      city: 'Pune',
      languages: ['English'],
      subjects: ['Physics'],
      education_level: 'Graduate',
    }),
  });
  assert.equal(crossRes.status, 403);

  // Empty languages rejected with 400
  const emptyLangRes = await fetch(`${baseUrl}/profiles/vol-karthik/preferences`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${karthikToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      city: 'Pune',
      languages: [],
      subjects: ['Physics'],
      education_level: 'Graduate',
    }),
  });
  assert.equal(emptyLangRes.status, 400);

  // Attempting to smuggle role/verified change is ignored; preferences update succeeds
  const validRes = await fetch(`${baseUrl}/profiles/vol-karthik/preferences`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${karthikToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      city: 'Pune',
      languages: ['English', 'Marathi'],
      subjects: ['Physics', 'Mathematics'],
      education_level: 'M.Sc Physics',
      role: 'coordinator',
      verified: true,
    }),
  });
  assert.equal(validRes.status, 200);
  const updated = (await validRes.json()) as {
    city: string;
    languages: string[];
    subjects: string[];
    role: string;
    verified: boolean;
  };
  assert.equal(updated.city, 'Pune');
  assert.deepEqual(updated.languages, ['English', 'Marathi']);
  assert.deepEqual(updated.subjects, ['Physics', 'Mathematics']);
  assert.equal(updated.role, 'volunteer');
  assert.equal(updated.verified, false);
});

test('open requests endpoint supports query, eligibleOnly, and dismiss-all alerts', async () => {
  db.reset();
  const arjunToken = await getToken('vol-arjun');
  const meeraToken = await getToken('stu-meera');

  const queryRes = await fetch(`${baseUrl}/requests/open?query=Mathematics&sortBy=soonest`, {
    headers: { Authorization: `Bearer ${arjunToken}` },
  });
  assert.equal(queryRes.status, 200);
  const queryItems = (await queryRes.json()) as Array<{ request: { exam_name: string } }>;
  assert.ok(queryItems.some((item) => item.request.exam_name.includes('Mathematics')));

  const eligibleRes = await fetch(`${baseUrl}/requests/open?eligibleOnly=true`, {
    headers: { Authorization: `Bearer ${arjunToken}` },
  });
  assert.equal(eligibleRes.status, 200);
  const eligibleItems = (await eligibleRes.json()) as Array<{
    eligibility: { eligible: boolean } | null;
  }>;
  assert.ok(eligibleItems.every((item) => item.eligibility?.eligible));

  // Cross-user dismiss-all rejected with 403
  const crossDismiss = await fetch(`${baseUrl}/alerts/dismiss-all`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${arjunToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId: 'stu-meera' }),
  });
  assert.equal(crossDismiss.status, 403);

  const dismissRes = await fetch(`${baseUrl}/alerts/dismiss-all`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${meeraToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ userId: 'stu-meera' }),
  });
  assert.equal(dismissRes.status, 200);
  const dismissJson = (await dismissRes.json()) as { dismissedCount: number };
  assert.ok(dismissJson.dismissedCount >= 1);
});


