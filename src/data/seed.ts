import type {
  AvailabilityWindow,
  Claim,
  ContactDetails,
  ExamRequest,
  InAppAlert,
  Profile,
} from '../types/schema.ts';

export const DEMO_ORG_NAMES: Record<string, string> = {
  'org-vision-demo': 'Vision Foundation (Demo)',
};

export const DEMO_PROFILES: Profile[] = [
  {
    id: 'stu-meera',
    role: 'student',
    display_name: 'Meera S. (Demo Student)',
    city: 'Bengaluru',
    languages: ['English', 'Kannada'],
    subjects: ['Mathematics', 'Physics'],
    education_level: 'Class 12',
    org_id: null,
    verified: false,
    is_adult_confirmed: false,
    is_minor_guardian_account: true,
    guardian_name: 'Lakshmi S.',
    completed_exams_count: 2,
    on_time_rate: 1.0,
    last_matched_at: null,
    created_at: '2026-10-01T08:00:00.000Z',
  },
  {
    id: 'stu-rohan',
    role: 'student',
    display_name: 'Rohan K. (Demo Student)',
    city: 'Mumbai',
    languages: ['English', 'Hindi'],
    subjects: ['Economics', 'History'],
    education_level: 'Undergraduate',
    org_id: null,
    verified: false,
    is_adult_confirmed: true,
    is_minor_guardian_account: false,
    guardian_name: null,
    completed_exams_count: 1,
    on_time_rate: 1.0,
    last_matched_at: null,
    created_at: '2026-10-05T09:00:00.000Z',
  },
  {
    id: 'vol-arjun',
    role: 'volunteer',
    display_name: 'Arjun V. (Demo Volunteer)',
    city: 'Bengaluru',
    languages: ['English', 'Kannada', 'Hindi'],
    subjects: ['Mathematics', 'Physics', 'Computer Science'],
    education_level: 'B.Tech Graduate',
    org_id: 'org-vision-demo',
    verified: true,
    is_adult_confirmed: true,
    is_minor_guardian_account: false,
    guardian_name: null,
    completed_exams_count: 8,
    on_time_rate: 0.98,
    last_matched_at: '2026-11-20T10:00:00.000Z',
    created_at: '2026-09-10T07:30:00.000Z',
  },
  {
    id: 'vol-priya',
    role: 'volunteer',
    display_name: 'Priya N. (Demo Volunteer)',
    city: 'Bengaluru',
    languages: ['English', 'Hindi', 'Tamil'],
    subjects: ['Economics', 'History', 'English'],
    education_level: 'M.A. Economics',
    org_id: null,
    verified: false,
    is_adult_confirmed: true,
    is_minor_guardian_account: false,
    guardian_name: null,
    completed_exams_count: 3,
    on_time_rate: 1.0,
    last_matched_at: '2026-11-28T11:00:00.000Z',
    created_at: '2026-09-15T10:00:00.000Z',
  },
  {
    id: 'vol-karthik',
    role: 'volunteer',
    display_name: 'Karthik R. (Demo Volunteer)',
    city: 'Bengaluru',
    languages: ['English', 'Telugu'],
    subjects: ['Physics', 'Chemistry', 'Mathematics'],
    education_level: 'B.Sc Physics',
    org_id: null,
    verified: false,
    is_adult_confirmed: true,
    is_minor_guardian_account: false,
    guardian_name: null,
    completed_exams_count: 1,
    on_time_rate: 1.0,
    last_matched_at: null,
    created_at: '2026-10-12T12:00:00.000Z',
  },
  {
    id: 'coord-das',
    role: 'coordinator',
    display_name: 'Ms. Das (Demo Coordinator)',
    city: 'Bengaluru',
    languages: ['English', 'Hindi', 'Bengali'],
    subjects: [],
    education_level: 'Program Coordinator',
    org_id: 'org-vision-demo',
    verified: true,
    is_adult_confirmed: true,
    is_minor_guardian_account: false,
    guardian_name: null,
    completed_exams_count: 0,
    on_time_rate: 1.0,
    last_matched_at: null,
    created_at: '2026-08-01T08:00:00.000Z',
  },
];

export const DEMO_CONTACTS: Record<string, ContactDetails> = {
  'stu-meera': {
    user_id: 'stu-meera',
    phone: '+91 90000 00101',
    email: 'meera.guardian.demo@example.invalid',
  },
  'stu-rohan': {
    user_id: 'stu-rohan',
    phone: '+91 90000 00102',
    email: 'rohan.demo@example.invalid',
  },
  'vol-arjun': {
    user_id: 'vol-arjun',
    phone: '+91 90000 00201',
    email: 'arjun.volunteer.demo@example.invalid',
  },
  'vol-priya': {
    user_id: 'vol-priya',
    phone: '+91 90000 00202',
    email: 'priya.volunteer.demo@example.invalid',
  },
  'vol-karthik': {
    user_id: 'vol-karthik',
    phone: '+91 90000 00203',
    email: 'karthik.volunteer.demo@example.invalid',
  },
  'coord-das': {
    user_id: 'coord-das',
    phone: '+91 90000 00301',
    email: 'coordinator.das.demo@example.invalid',
  },
};

function offsetDayRange(daysOffset: number, startHour: number, startMin: number, endHour: number, endMin: number): {
  start_at: string;
  end_at: string;
} {
  const base = new Date();
  base.setDate(base.getDate() + daysOffset);
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), startHour, startMin, 0, 0);
  const end = new Date(base.getFullYear(), base.getMonth(), base.getDate(), endHour, endMin, 0, 0);
  return {
    start_at: start.toISOString(),
    end_at: end.toISOString(),
  };
}

export function createInitialDemoRequests(): ExamRequest[] {
  const urgentSlot = offsetDayRange(2, 9, 30, 12, 30);
  const mathSlot = offsetDayRange(5, 10, 0, 13, 0);
  const matchedSlot = offsetDayRange(9, 14, 0, 17, 0);
  const completedSlot = offsetDayRange(-5, 9, 30, 12, 30);
  const hindiSlot = offsetDayRange(12, 10, 0, 13, 0);

  return [
    {
      id: 'req-demo-math-01',
      student_id: 'stu-meera',
      exam_name: 'Class 12 Mathematics Board Prep [Demo]',
      subject: 'Mathematics',
      language: 'English',
      level: 'Class 12',
      ...mathSlot,
      venue_name: 'National Public School Centre, Indiranagar',
      venue_city: 'Bengaluru',
      notes: 'Clear dictation of geometry figures and step-by-step algebra notation helpful.',
      eligibility_note: 'Board rules require a non-mathematics graduate or Class 11 student.',
      guardian_managed: true,
      status: 'open',
      cancel_reason: null,
      created_at: '2026-12-01T09:00:00.000Z',
    },
    {
      id: 'req-demo-physics-02',
      student_id: 'stu-meera',
      exam_name: 'Class 12 Physics Unit Assessment [Demo]',
      subject: 'Physics',
      language: 'English',
      level: 'Class 12',
      ...urgentSlot,
      venue_name: 'Vidya Niketan Exam Hall, Koramangala',
      venue_city: 'Bengaluru',
      notes: 'Meet guardian at main reception 30 minutes prior for hall pass check.',
      eligibility_note: 'Non-science graduate or Class 11 scribe preferred per centre guidelines.',
      guardian_managed: true,
      status: 'open',
      cancel_reason: null,
      created_at: '2026-12-02T10:00:00.000Z',
    },
    {
      id: 'req-demo-econ-03',
      student_id: 'stu-rohan',
      exam_name: 'B.A. Macroeconomics Semester Paper [Demo]',
      subject: 'Economics',
      language: 'English',
      level: 'Undergraduate',
      ...matchedSlot,
      venue_name: 'St. Xavier Exam Block B, Fort',
      venue_city: 'Mumbai',
      notes: 'Includes short-answer graphs and statistical tables.',
      eligibility_note: 'University scribe authorization letter verified at Gate 2.',
      guardian_managed: false,
      status: 'matched',
      cancel_reason: null,
      created_at: '2026-12-01T11:30:00.000Z',
    },
    {
      id: 'req-demo-chem-04',
      student_id: 'stu-meera',
      exam_name: 'Class 12 Chemistry Practical Theory [Demo]',
      subject: 'Chemistry',
      language: 'English',
      level: 'Class 12',
      ...completedSlot,
      venue_name: 'National Public School Centre, Indiranagar',
      venue_city: 'Bengaluru',
      notes: 'Completed examination session for post-exam feedback testing.',
      eligibility_note: 'Standard board scribe rules verified.',
      guardian_managed: true,
      status: 'completed',
      cancel_reason: null,
      created_at: '2026-11-20T08:30:00.000Z',
    },
    {
      id: 'req-demo-hist-05',
      student_id: 'stu-rohan',
      exam_name: 'Modern Indian History Elective [Demo]',
      subject: 'History',
      language: 'Hindi',
      level: 'Undergraduate',
      ...hindiSlot,
      venue_name: 'University Humanities Wing, Kalina',
      venue_city: 'Mumbai',
      notes: 'Essay-style paper in Hindi medium.',
      eligibility_note: 'Fluent Hindi dictation and neat handwriting needed.',
      guardian_managed: false,
      status: 'open',
      cancel_reason: null,
      created_at: '2026-12-03T12:00:00.000Z',
    },
  ];
}

export function createInitialDemoClaims(): Claim[] {
  return [
    {
      id: 'claim-demo-01',
      request_id: 'req-demo-math-01',
      volunteer_id: 'vol-priya',
      status: 'pending',
      eligibility_confirmed: true,
      withdraw_reason: null,
      created_at: '2026-12-03T09:15:00.000Z',
      decided_at: null,
    },
    {
      id: 'claim-demo-02',
      request_id: 'req-demo-econ-03',
      volunteer_id: 'vol-arjun',
      status: 'accepted',
      eligibility_confirmed: true,
      withdraw_reason: null,
      created_at: '2026-12-02T14:00:00.000Z',
      decided_at: '2026-12-02T16:00:00.000Z',
    },
    {
      id: 'claim-demo-03',
      request_id: 'req-demo-econ-03',
      volunteer_id: 'vol-priya',
      status: 'standby',
      eligibility_confirmed: true,
      withdraw_reason: null,
      created_at: '2026-12-02T15:00:00.000Z',
      decided_at: '2026-12-02T16:00:00.000Z',
    },
    {
      id: 'claim-demo-04',
      request_id: 'req-demo-chem-04',
      volunteer_id: 'vol-arjun',
      status: 'accepted',
      eligibility_confirmed: true,
      withdraw_reason: null,
      created_at: '2026-11-21T10:00:00.000Z',
      decided_at: '2026-11-22T09:00:00.000Z',
    },
  ];
}

export function createInitialAlerts(): InAppAlert[] {
  return [
    {
      id: 'alert-demo-meera-1',
      user_id: 'stu-meera',
      message: 'Priya N. (Demo Volunteer) submitted a claim for Class 12 Mathematics Board Prep [Demo]. Review and accept a scribe.',
      created_at: '2026-12-03T09:20:00.000Z',
      read: false,
    },
    {
      id: 'alert-demo-arjun-1',
      user_id: 'vol-arjun',
      message: 'Reminder: Your matched exam "B.A. Macroeconomics Semester Paper [Demo]" is scheduled soon. Download the .ics calendar invite from My Schedule.',
      created_at: '2026-12-04T08:00:00.000Z',
      read: false,
    },
  ];
}

export function createInitialAvailabilityWindows(): AvailabilityWindow[] {
  return [
    {
      id: 'avail-demo-arjun-1',
      volunteer_id: 'vol-arjun',
      day_of_week: 'Any',
      start_time: '09:00',
      end_time: '17:00',
      city: 'Bengaluru',
      notify_matching: true,
      created_at: '2026-11-15T10:00:00.000Z',
    },
    {
      id: 'avail-demo-priya-1',
      volunteer_id: 'vol-priya',
      day_of_week: 'Any',
      start_time: '09:00',
      end_time: '14:00',
      city: 'Bengaluru',
      notify_matching: true,
      created_at: '2026-11-18T11:00:00.000Z',
    },
  ];
}
