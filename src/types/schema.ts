export type UserRole = 'student' | 'volunteer' | 'coordinator';

export type RequestStatus = 'open' | 'matched' | 'completed' | 'cancelled' | 'unfilled';

export type ClaimStatus = 'pending' | 'accepted' | 'standby' | 'declined' | 'withdrawn';

/**
 * Mirrors `profiles` table in Section 11 of the PRD.
 */
export interface Profile {
  id: string;
  role: UserRole;
  display_name: string;
  city: string | null;
  languages: string[];
  subjects: string[];
  education_level: string | null;
  org_id: string | null;
  verified: boolean;
  is_adult_confirmed: boolean;
  guardian_name?: string | null;
  is_minor_guardian_account?: boolean;
  completed_exams_count: number;
  on_time_rate: number; // 0..1
  last_matched_at: string | null;
  created_at: string;
}

/**
 * Public view of a profile (used in lists before contact details are revealed).
 */
export interface PublicProfile {
  id: string;
  role: UserRole;
  display_name: string;
  city: string | null;
  languages: string[];
  subjects: string[];
  education_level: string | null;
  verified: boolean;
  org_name?: string | null;
  completed_exams_count: number;
  on_time_rate: number;
  last_matched_at: string | null;
}

/**
 * Mirrors `contact_details` table in Section 11 of the PRD.
 * Never exposed in lists; released only to the matched pair while the match is active.
 */
export interface ContactDetails {
  user_id: string;
  phone: string | null;
  email: string | null;
}

/**
 * Mirrors `exam_requests` table in Section 11 of the PRD.
 */
export interface ExamRequest {
  id: string;
  student_id: string;
  exam_name: string;
  subject: string;
  language: string;
  level: string | null;
  start_at: string;
  end_at: string;
  venue_name: string;
  venue_city: string;
  notes: string | null;
  eligibility_note: string | null;
  guardian_managed: boolean;
  status: RequestStatus;
  cancel_reason: string | null;
  created_at: string;
}

/**
 * Mirrors `claims` table in Section 11 of the PRD.
 */
export interface Claim {
  id: string;
  request_id: string;
  volunteer_id: string;
  status: ClaimStatus;
  withdraw_reason: string | null;
  eligibility_confirmed: boolean;
  created_at: string;
  decided_at: string | null;
}

export interface ClaimWithVolunteer extends Claim {
  volunteer: PublicProfile;
  ranking?: CandidateRankResult;
}

export interface RequestDetail {
  request: ExamRequest;
  student: PublicProfile;
  claims: ClaimWithVolunteer[];
  myClaim: Claim | null;
  counterpartyContact: ContactDetails | null;
  conflictCheck: HardFilterResult | null;
  myFeedback: Feedback | null;
  feedbackReceivedCount: number;
}

export interface RequestFilters {
  query?: string;
  city?: string;
  subject?: string;
  language?: string;
  dateFrom?: string; // YYYY-MM-DD
  dateTo?: string;   // YYYY-MM-DD
  eligibleOnly?: boolean;
  matchesAvailabilityOnly?: boolean;
  within72Hours?: boolean;
  sortBy?: 'soonest' | 'best_fit';
}

export interface UpdateProfilePreferencesInput {
  city: string | null;
  languages: string[];
  subjects: string[];
  education_level: string | null;
}

export interface CreateRequestInput {
  exam_name: string;
  subject: string;
  language: string;
  level: string;
  date: string;      // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string;   // HH:mm
  venue_name: string;
  venue_city: string;
  notes: string;
  eligibility_note: string;
  guardian_managed: boolean;
}

export interface ScheduleItem {
  request: ExamRequest;
  claim: Claim | null;
  counterpartyName: string;
  counterpartyContact: ContactDetails | null;
  isUpcomingSoon: boolean; // within 7 days
}

export interface InAppAlert {
  id: string;
  user_id: string;
  message: string;
  created_at: string;
  read: boolean;
}

export interface ProblemReport {
  id: string;
  request_id: string;
  reported_by_id: string;
  category: 'safety' | 'no_show_risk' | 'eligibility' | 'other';
  details: string;
  created_at: string;
}

/**
 * Mirrors `feedback` table in Section 11 of the PRD (P1).
 */
export interface Feedback {
  id: string;
  request_id: string;
  from_user: string;
  on_time: boolean;
  followed_instructions: boolean;
  would_work_again: boolean;
  created_at: string;
}

export interface SubmitFeedbackInput {
  on_time: boolean;
  followed_instructions: boolean;
  would_work_again: boolean;
}

export interface CoordinatorOverview {
  coordinator: Profile;
  orgName: string;
  volunteers: Profile[];
  unfilledRequests: Array<{
    request: ExamRequest;
    studentName: string;
    pendingClaimsCount: number;
    hoursUntilExam: number;
  }>;
  recentReports: Array<
    ProblemReport & {
      examName?: string;
      reporterName?: string;
    }
  >;
}

export interface HardFilterResult {
  eligible: boolean;
  reasons: string[];
  conflictWith: ExamRequest | null;
}

export interface RankingWeights {
  subjectFamiliarity: number;
  distanceToVenue: number;
  verifiedByOrg: number;
  completedHistory: number;
  timeSinceLastMatch: number;
}

export interface CandidateRankResult {
  score: number;
  reasons: string[];
}

export type AppLanguage = 'en' | 'hi';

export type TextSizeScale = 'normal' | 'large' | 'xl';

export type AvailabilityDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun' | 'Any';

export interface AvailabilityWindow {
  id: string;
  volunteer_id: string;
  day_of_week: AvailabilityDay;
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  city: string | null;
  notify_matching: boolean;
  created_at: string;
}

export interface CreateAvailabilityInput {
  day_of_week: AvailabilityDay;
  start_time: string;
  end_time: string;
  city: string;
  notify_matching: boolean;
}

export interface ReminderPreferences {
  user_id: string;
  in_app_enabled: boolean;
  email_opt_in: boolean;
  updated_at: string;
}

export interface CoordinatorAuditLog {
  id: string;
  coordinator_id: string;
  volunteer_id: string;
  volunteer_name?: string;
  coordinator_name?: string;
  action: 'verified' | 'revoked';
  org_id: string | null;
  created_at: string;
}

export interface RegisterUserInput {
  email: string;
  password: string;
  displayName: string;
  role: UserRole;
  city: string;
  languages: string[];
  subjects?: string[];
  educationLevel?: string;
  phone: string;
  isMinorGuardian?: boolean;
  guardianName?: string;
  adultConfirmed?: boolean;
}

export interface LoginUserInput {
  email: string;
  password: string;
}

