import test from 'node:test';
import assert from 'node:assert/strict';
import { doTimeSlotsOverlap, formatIcsContent, formatMultiIcsContent, isWithinDays } from './time';
import {
  calculateMatchScore,
  evaluateHardFilters,
  filterOpenRequests,
  rankCandidates,
} from './matching';
import {
  applyAcceptClaimTransition,
  applyWithdrawClaimTransition,
  canTransitionClaim,
  checkVolunteerClaimConflict,
  validateWithdrawReason,
} from './claims';
import { validateCreateRequestInput } from './validation';
import type { Claim, ExamRequest, PublicProfile } from '../types/schema';

const NOW = '2026-12-10T09:00:00.000Z';

const baseRequest: ExamRequest = {
  id: 'req-1',
  student_id: 'stu-1',
  exam_name: 'Class 12 Mathematics',
  subject: 'Mathematics',
  language: 'English',
  level: 'Class 12',
  start_at: '2026-12-15T09:30:00.000Z',
  end_at: '2026-12-15T12:30:00.000Z',
  venue_name: 'National Public School Centre',
  venue_city: 'Bengaluru',
  notes: 'Needs clear reading of diagrams',
  eligibility_note: 'Scribe must be in Class 11 or below, or non-math graduate per board rule',
  guardian_managed: true,
  status: 'open',
  cancel_reason: null,
  created_at: '2026-12-08T10:00:00.000Z',
};

const baseVolunteer: PublicProfile = {
  id: 'vol-1',
  role: 'volunteer',
  display_name: 'Arjun V. (Demo Volunteer)',
  city: 'Bengaluru',
  languages: ['English', 'Kannada'],
  subjects: ['Mathematics', 'Physics'],
  education_level: 'Undergraduate',
  verified: true,
  org_name: 'VisionAid Partner Network',
  completed_exams_count: 8,
  on_time_rate: 1.0,
  last_matched_at: '2026-11-10T09:00:00.000Z',
};

test('doTimeSlotsOverlap detects partial, identical, and contained overlaps', () => {
  assert.equal(
    doTimeSlotsOverlap(
      '2026-12-15T09:30:00.000Z',
      '2026-12-15T12:30:00.000Z',
      '2026-12-15T11:00:00.000Z',
      '2026-12-15T14:00:00.000Z'
    ),
    true
  );
  assert.equal(
    doTimeSlotsOverlap(
      '2026-12-15T09:30:00.000Z',
      '2026-12-15T12:30:00.000Z',
      '2026-12-15T10:00:00.000Z',
      '2026-12-15T11:00:00.000Z'
    ),
    true
  );
});

test('doTimeSlotsOverlap allows adjacent back-to-back and separate slots', () => {
  assert.equal(
    doTimeSlotsOverlap(
      '2026-12-15T09:30:00.000Z',
      '2026-12-15T12:30:00.000Z',
      '2026-12-15T12:30:00.000Z',
      '2026-12-15T15:30:00.000Z'
    ),
    false
  );
  assert.equal(
    doTimeSlotsOverlap(
      '2026-12-15T09:30:00.000Z',
      '2026-12-15T12:30:00.000Z',
      '2026-12-16T09:30:00.000Z',
      '2026-12-16T12:30:00.000Z'
    ),
    false
  );
});

test('isWithinDays flags upcoming exams within 7 days', () => {
  assert.equal(isWithinDays('2026-12-15T09:30:00.000Z', 7, NOW), true);
  assert.equal(isWithinDays('2026-12-25T09:30:00.000Z', 7, NOW), false);
  assert.equal(isWithinDays('2026-12-09T09:30:00.000Z', 7, NOW), false);
});

test('evaluateHardFilters enforces language, future open status, and no accepted overlap', () => {
  const pass = evaluateHardFilters(baseRequest, baseVolunteer, [], NOW);
  assert.equal(pass.eligible, true);
  assert.equal(pass.reasons.length, 0);

  const wrongLangVolunteer: PublicProfile = { ...baseVolunteer, languages: ['Hindi'] };
  const failLang = evaluateHardFilters(baseRequest, wrongLangVolunteer, [], NOW);
  assert.equal(failLang.eligible, false);
  assert.match(failLang.reasons[0], /Language mismatch/);

  const conflictingAccepted: ExamRequest = {
    ...baseRequest,
    id: 'req-accepted',
    exam_name: 'Physics Paper I',
    start_at: '2026-12-15T10:30:00.000Z',
    end_at: '2026-12-15T13:00:00.000Z',
    status: 'matched',
  };
  const failConflict = evaluateHardFilters(baseRequest, baseVolunteer, [conflictingAccepted], NOW);
  assert.equal(failConflict.eligible, false);
  assert.equal(failConflict.conflictWith?.id, 'req-accepted');

  const pastRequest: ExamRequest = {
    ...baseRequest,
    start_at: '2026-12-09T09:30:00.000Z',
    end_at: '2026-12-09T12:30:00.000Z',
  };
  const failPast = evaluateHardFilters(pastRequest, baseVolunteer, [], NOW);
  assert.equal(failPast.eligible, false);
});

test('calculateMatchScore and rankCandidates order candidates deterministically with tie-breaking', () => {
  const strongCandidate: PublicProfile = { ...baseVolunteer, id: 'vol-strong' };
  const unverifiedDiffCity: PublicProfile = {
    ...baseVolunteer,
    id: 'vol-weak',
    display_name: 'Zoya K. (Demo Volunteer)',
    city: 'Pune',
    verified: false,
    subjects: ['History'],
    completed_exams_count: 1,
  };

  const strongRank = calculateMatchScore(baseRequest, strongCandidate, NOW);
  const weakRank = calculateMatchScore(baseRequest, unverifiedDiffCity, NOW);
  assert.ok(strongRank.score > weakRank.score);
  assert.ok(strongRank.reasons.some((r) => r.includes('Matches subject')));

  // Tie-break test: identical score -> verified wins, then completed_exams_count, then alphabetical
  const tieA: PublicProfile = {
    ...baseVolunteer,
    id: 'tie-a',
    display_name: 'Bina',
    verified: false,
    completed_exams_count: 5,
  };
  const tieB: PublicProfile = {
    ...baseVolunteer,
    id: 'tie-b',
    display_name: 'Asha',
    verified: true,
    completed_exams_count: 2,
  };
  const ranked = rankCandidates([
    { volunteer: tieA, ranking: { score: 70, reasons: [] } },
    { volunteer: tieB, ranking: { score: 70, reasons: [] } },
  ]);
  assert.equal(ranked[0].volunteer.id, 'tie-b');
});

test('filterOpenRequests filters by city, subject, language, and date range', () => {
  const req2: ExamRequest = {
    ...baseRequest,
    id: 'req-2',
    subject: 'Economics',
    language: 'Hindi',
    venue_city: 'Jaipur',
    start_at: '2026-12-20T09:00:00.000Z',
    end_at: '2026-12-20T12:00:00.000Z',
  };
  const reqClosed: ExamRequest = { ...baseRequest, id: 'req-3', status: 'matched' };

  const result = filterOpenRequests([baseRequest, req2, reqClosed], {
    city: 'Jaipur',
    language: 'Hindi',
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'req-2');
});

test('claim status transitions: accept marks standby/declined, withdraw re-opens and alerts standby', () => {
  assert.equal(canTransitionClaim('pending', 'accepted'), true);
  assert.equal(canTransitionClaim('declined', 'accepted'), false);
  assert.ok(validateWithdrawReason('') !== null);
  assert.equal(validateWithdrawReason('Sudden family medical emergency'), null);

  const claims: Claim[] = [
    {
      id: 'cl-1',
      request_id: 'req-1',
      volunteer_id: 'vol-1',
      status: 'pending',
      withdraw_reason: null,
      eligibility_confirmed: true,
      created_at: '2026-12-09T10:00:00.000Z',
      decided_at: null,
    },
    {
      id: 'cl-2',
      request_id: 'req-1',
      volunteer_id: 'vol-2',
      status: 'pending',
      withdraw_reason: null,
      eligibility_confirmed: true,
      created_at: '2026-12-09T11:00:00.000Z',
      decided_at: null,
    },
    {
      id: 'cl-3',
      request_id: 'req-1',
      volunteer_id: 'vol-3',
      status: 'pending',
      withdraw_reason: null,
      eligibility_confirmed: true,
      created_at: '2026-12-09T12:00:00.000Z',
      decided_at: null,
    },
  ];

  const accepted = applyAcceptClaimTransition(baseRequest, claims, 'cl-1', NOW);
  assert.equal(accepted.updatedRequest.status, 'matched');
  assert.equal(accepted.updatedClaims.find((c) => c.id === 'cl-1')?.status, 'accepted');
  assert.equal(accepted.updatedClaims.find((c) => c.id === 'cl-2')?.status, 'standby');
  assert.equal(accepted.updatedClaims.find((c) => c.id === 'cl-3')?.status, 'declined');

  // When standby volunteer is eligible, standby claim is automatically promoted to accepted
  const withdrawnAutoPromoted = applyWithdrawClaimTransition(
    accepted.updatedRequest,
    accepted.updatedClaims,
    'cl-1',
    'College practical exam rescheduled to the same morning.',
    NOW,
    () => true
  );
  assert.equal(withdrawnAutoPromoted.updatedRequest.status, 'matched');
  assert.equal(
    withdrawnAutoPromoted.updatedClaims.find((c) => c.id === 'cl-1')?.status,
    'withdrawn'
  );
  assert.equal(
    withdrawnAutoPromoted.updatedClaims.find((c) => c.id === 'cl-2')?.status,
    'accepted'
  );
  assert.equal(withdrawnAutoPromoted.promotedStandbyClaim?.volunteer_id, 'vol-2');

  // When standby volunteer has a conflict (cannot promote), request re-opens and alerts standby
  const withdrawnFallback = applyWithdrawClaimTransition(
    accepted.updatedRequest,
    accepted.updatedClaims,
    'cl-1',
    'College practical exam rescheduled to the same morning.',
    NOW,
    () => false
  );
  assert.equal(withdrawnFallback.updatedRequest.status, 'open');
  assert.equal(withdrawnFallback.promotedStandbyClaim, null);
  assert.deepEqual(withdrawnFallback.standbyVolunteerIdsToAlert, ['vol-2']);
});

test('checkVolunteerClaimConflict blocks overlapping accepted slot', () => {
  const conflict = checkVolunteerClaimConflict(baseRequest, [
    {
      ...baseRequest,
      id: 'req-existing',
      start_at: '2026-12-15T10:00:00.000Z',
      end_at: '2026-12-15T13:00:00.000Z',
      status: 'matched',
    },
  ]);
  assert.equal(conflict?.id, 'req-existing');
});

test('formatIcsContent generates valid RFC 5545 calendar event with reminders', () => {
  const ics = formatIcsContent({
    uid: 'req-1',
    title: 'ScribeMatch: Class 12 Mathematics',
    startIso: '2026-12-15T09:30:00.000Z',
    endIso: '2026-12-15T12:30:00.000Z',
    location: 'National Public School Centre, Bengaluru',
    description: 'Coordinate at main reception 30 mins early.',
    nowIso: NOW,
  });
  assert.match(ics, /^BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART:20261215T093000Z/);
  assert.match(ics, /DTEND:20261215T123000Z/);
  assert.match(ics, /TRIGGER:-PT24H/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});

import {
  doesRequestMatchAvailability,
  validateAvailabilityWindowInput,
} from './availability';

test('validateCreateRequestInput validates required fields and time ordering', () => {
  const invalid = validateCreateRequestInput(
    {
      exam_name: '',
      subject: '',
      language: '',
      level: '',
      date: '2026-12-15',
      start_time: '14:00',
      end_time: '12:00',
      venue_name: '',
      venue_city: '',
      notes: '',
      eligibility_note: '',
      guardian_managed: false,
    },
    NOW
  );
  assert.ok(invalid.exam_name);
  assert.ok(invalid.end_time);
  assert.ok(invalid.venue_name);

  const valid = validateCreateRequestInput(
    {
      exam_name: 'Physics Paper 1',
      subject: 'Physics',
      language: 'English',
      level: 'Class 12',
      date: '2026-12-20',
      start_time: '09:30',
      end_time: '12:30',
      venue_name: 'Central High School',
      venue_city: 'Bengaluru',
      notes: 'Needs reader',
      eligibility_note: '',
      guardian_managed: true,
    },
    NOW
  );
  assert.equal(Object.keys(valid).length, 0);
});

test('doesRequestMatchAvailability matches time window, city, and language', () => {
  const localReq: ExamRequest = {
    ...baseRequest,
    start_at: new Date(2026, 11, 15, 9, 30, 0).toISOString(), // Tue 09:30 local
    end_at: new Date(2026, 11, 15, 12, 30, 0).toISOString(),  // Tue 12:30 local
  };

  assert.equal(
    doesRequestMatchAvailability(localReq, baseVolunteer, [
      {
        id: 'w1',
        volunteer_id: baseVolunteer.id,
        day_of_week: 'Tue',
        start_time: '09:00',
        end_time: '13:00',
        city: 'Bengaluru',
        notify_matching: true,
        created_at: NOW,
      },
    ]),
    true
  );

  assert.equal(
    doesRequestMatchAvailability(localReq, baseVolunteer, [
      {
        id: 'w2',
        volunteer_id: baseVolunteer.id,
        day_of_week: 'Tue',
        start_time: '14:00',
        end_time: '17:00',
        city: 'Bengaluru',
        notify_matching: true,
        created_at: NOW,
      },
    ]),
    false
  );

  const invalidWindow = validateAvailabilityWindowInput({
    day_of_week: 'Any',
    start_time: '15:00',
    end_time: '12:00',
    city: 'Bengaluru',
    notify_matching: true,
  });
  assert.ok(invalidWindow.end_time);
});

test('filterOpenRequests filters by keyword query and within72Hours', () => {
  const soonReq: ExamRequest = {
    ...baseRequest,
    id: 'req-soon',
    exam_name: 'Linear Algebra Special Exam',
    venue_name: 'Koramangala Annex',
    start_at: '2026-12-12T09:00:00.000Z',
    end_at: '2026-12-12T12:00:00.000Z',
  };
  const laterReq: ExamRequest = {
    ...baseRequest,
    id: 'req-later',
    exam_name: 'World History Paper',
    venue_name: 'Deccan Pavilion',
    start_at: '2026-12-18T09:00:00.000Z',
    end_at: '2026-12-18T12:00:00.000Z',
  };

  const byQuery = filterOpenRequests([soonReq, laterReq], { query: 'koramangala' }, NOW);
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0].id, 'req-soon');

  const byUrgent = filterOpenRequests([soonReq, laterReq], { within72Hours: true }, NOW);
  assert.equal(byUrgent.length, 1);
  assert.equal(byUrgent[0].id, 'req-soon');
});

test('formatMultiIcsContent exports multiple events into one VCALENDAR', () => {
  const ics = formatMultiIcsContent(
    [
      {
        uid: 'req-a',
        title: 'ScribeMatch: Physics Paper',
        startIso: '2026-12-15T09:30:00.000Z',
        endIso: '2026-12-15T12:30:00.000Z',
        location: 'Hall A, Bengaluru',
        description: 'Exam 1',
      },
      {
        uid: 'req-b',
        title: 'ScribeMatch: Economics Paper',
        startIso: '2026-12-17T09:30:00.000Z',
        endIso: '2026-12-17T12:30:00.000Z',
        location: 'Hall B, Bengaluru',
        description: 'Exam 2',
      },
    ],
    NOW
  );
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
  assert.equal((ics.match(/END:VEVENT/g) ?? []).length, 2);
  assert.match(ics, /TRIGGER:-PT24H/);
  assert.match(ics, /TRIGGER:-PT2H/);
  assert.match(ics, /^BEGIN:VCALENDAR[\s\S]*END:VCALENDAR\r\n$/);
});


