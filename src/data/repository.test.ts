import assert from 'node:assert/strict';
import test from 'node:test';
import {
  acceptClaim,
  claimRequest,
  createAvailabilityWindow,
  createRequest,
  deleteAccountAndData,
  getCoordinatorOverview,
  getMySchedule,
  getReminderPreferences,
  getRequestDetail,
  listAvailabilityWindows,
  listCoordinatorAuditLogs,
  listMyAlerts,
  listOpenRequests,
  loginUser,
  markRequestCompleted,
  registerUser,
  requestAccountRecovery,
  resetDemoStore,
  setVolunteerVerification,
  submitFeedback,
  updateReminderPreferences,
  withdrawClaim,
} from './repository.ts';

test('contact details stay hidden until a claim is accepted', async () => {
  await resetDemoStore();
  const openDetail = await getRequestDetail('req-demo-math-01', 'vol-arjun');
  assert.equal(openDetail.counterpartyContact, null);

  const claim = await claimRequest('req-demo-math-01', 'vol-arjun', true);
  assert.equal(claim.status, 'pending');

  const accepted = await acceptClaim(claim.id, 'stu-meera');
  assert.equal(accepted.request.status, 'matched');
  assert.ok(accepted.contact?.phone);

  const volDetail = await getRequestDetail('req-demo-math-01', 'vol-arjun');
  assert.ok(volDetail.counterpartyContact?.email);
});

test('conflict prevention blocks claiming an overlapping slot for vol-arjun', async () => {
  await resetDemoStore();
  // vol-arjun already has an accepted claim on req-demo-econ-03 (+9 days, 14:00-17:00)
  const dateObj = new Date();
  dateObj.setDate(dateObj.getDate() + 9);
  const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(
    dateObj.getDate()
  ).padStart(2, '0')}`;

  const overlappingReq = await createRequest('stu-meera', {
    exam_name: 'Overlapping Slot Test [Exam]',
    subject: 'Physics',
    language: 'English',
    level: 'Class 12',
    date: dateStr,
    start_time: '15:00',
    end_time: '17:30',
    venue_name: 'Centre X',
    venue_city: 'Bengaluru',
    notes: '',
    eligibility_note: '',
    guardian_managed: true,
  });

  await assert.rejects(
    () => claimRequest(overlappingReq.id, 'vol-arjun', true),
    /Time conflict/
  );
});

test('withdrawing an accepted claim automatically promotes standby and transfers contact reveal', async () => {
  await resetDemoStore();
  // req-demo-econ-03 is matched with vol-arjun accepted and vol-priya standby
  const updated = await withdrawClaim(
    'claim-demo-02',
    'vol-arjun',
    'Unavoidable travel schedule change.'
  );
  assert.equal(updated.status, 'matched');

  const priyaDetail = await getRequestDetail('req-demo-econ-03', 'vol-priya');
  assert.equal(priyaDetail.myClaim?.status, 'accepted');
  assert.ok(priyaDetail.counterpartyContact?.email);
});

test('withdrawing an accepted claim with no standby re-opens the request', async () => {
  await resetDemoStore();
  // Claim and accept on req-demo-physics-02 (only 1 volunteer claimed)
  const claim = await claimRequest('req-demo-physics-02', 'vol-arjun', true);
  await acceptClaim(claim.id, 'stu-meera');
  const updated = await withdrawClaim(
    claim.id,
    'vol-arjun',
    'Family commitment came up unexpectedly.'
  );
  assert.equal(updated.status, 'open');
});

test('markRequestCompleted hides contact details and allows structured feedback', async () => {
  await resetDemoStore();
  const claim = await claimRequest('req-demo-physics-02', 'vol-arjun', true);
  await acceptClaim(claim.id, 'stu-meera');

  const completed = await markRequestCompleted('req-demo-physics-02', 'stu-meera');
  assert.equal(completed.status, 'completed');

  const detail = await getRequestDetail('req-demo-physics-02', 'vol-arjun');
  assert.equal(detail.counterpartyContact, null);

  const fb = await submitFeedback('req-demo-physics-02', 'stu-meera', {
    on_time: true,
    followed_instructions: true,
    would_work_again: true,
  });
  assert.equal(fb.on_time, true);
});

test('coordinator can inspect unfilled requests and verify volunteers', async () => {
  await resetDemoStore();
  const overview = await getCoordinatorOverview('coord-das');
  assert.ok(overview.unfilledRequests.length >= 1);

  const verifiedVol = await setVolunteerVerification('vol-priya', 'coord-das', true);
  assert.equal(verifiedVol.verified, true);
});

test('student can create a request and volunteer can filter open requests', async () => {
  await resetDemoStore();
  const dateObj = new Date();
  dateObj.setDate(dateObj.getDate() + 14);
  const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(
    dateObj.getDate()
  ).padStart(2, '0')}`;

  await createRequest('stu-meera', {
    exam_name: 'Filter Verification Test',
    subject: 'Computer Science',
    language: 'English',
    level: 'Class 12',
    date: dateStr,
    start_time: '10:00',
    end_time: '12:00',
    venue_name: 'Tech Centre',
    venue_city: 'Bengaluru',
    notes: '',
    eligibility_note: '',
    guardian_managed: true,
  });

  const filtered = await listOpenRequests({ query: 'Filter Verification' }, 'vol-arjun');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].request.subject, 'Computer Science');
});

test('creating a matching exam request alerts volunteers with matching availability windows', async () => {
  await resetDemoStore();
  await createAvailabilityWindow('vol-karthik', {
    day_of_week: 'Any',
    start_time: '08:00',
    end_time: '18:00',
    city: 'Bengaluru',
    notify_matching: true,
  });

  const dateObj = new Date();
  dateObj.setDate(dateObj.getDate() + 15);
  const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(
    dateObj.getDate()
  ).padStart(2, '0')}`;

  await createRequest('stu-meera', {
    exam_name: 'Availability Alert Match Exam',
    subject: 'Physics',
    language: 'English',
    level: 'Class 12',
    date: dateStr,
    start_time: '10:00',
    end_time: '12:00',
    venue_name: 'Hall Z',
    venue_city: 'Bengaluru',
    notes: '',
    eligibility_note: '',
    guardian_managed: true,
  });

  const alerts = await listMyAlerts('vol-karthik');
  assert.ok(alerts.some((a) => a.message.includes('Availability Alert Match Exam')));
});

test('US-7 cross-user isolation and free-tier reminder preferences', async () => {
  await resetDemoStore();
  await assert.rejects(
    () => getMySchedule('vol-arjun', 'volunteer', 'vol-priya'),
    /Unauthorized/
  );
  await assert.rejects(
    () => listAvailabilityWindows('vol-arjun', 'vol-priya'),
    /Unauthorized/
  );

  const initial = await getReminderPreferences('vol-arjun');
  assert.equal(initial.email_opt_in, false);

  const updated = await updateReminderPreferences('vol-arjun', true);
  assert.equal(updated.email_opt_in, true);
});

test('deleteAccountAndData blocks cross-user deletion and deletes user PII while promoting standby', async () => {
  await resetDemoStore();
  await assert.rejects(
    () => deleteAccountAndData('vol-arjun', 'vol-priya'),
    /Unauthorized/
  );

  const res = await deleteAccountAndData('vol-arjun', 'vol-arjun');
  assert.equal(res.deletedProfileId, 'vol-arjun');

  const priyaDetail = await getRequestDetail('req-demo-econ-03', 'vol-priya');
  assert.equal(priyaDetail.myClaim?.status, 'accepted');
});

test('repository auth functions and coordinator audit log retrieval', async () => {
  await resetDemoStore();
  const reg = await registerUser({
    email: 'repo.test.user@example.invalid',
    password: 'Password123!',
    displayName: 'Repo Test Student',
    role: 'student',
    city: 'Mumbai',
    languages: ['English'],
    phone: '+91 98765 43210',
  });
  assert.ok(reg.token);

  const loggedIn = await loginUser({
    email: 'repo.test.user@example.invalid',
    password: 'Password123!',
  });
  assert.equal(loggedIn.profile.id, reg.profile.id);

  const recovery = await requestAccountRecovery('repo.test.user@example.invalid');
  assert.ok(recovery.recoveryToken);

  await setVolunteerVerification('vol-priya', 'coord-das', true);
  const logs = await listCoordinatorAuditLogs('coord-das');
  assert.ok(logs.some((l) => l.volunteer_id === 'vol-priya' && l.action === 'verified'));
});
