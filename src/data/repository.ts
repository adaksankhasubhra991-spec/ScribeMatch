import {
  doesRequestMatchAvailability,
  validateAvailabilityWindowInput,
} from '../logic/availability.ts';
import {
  applyAcceptClaimTransition,
  applyWithdrawClaimTransition,
  checkVolunteerClaimConflict,
  validateWithdrawReason,
} from '../logic/claims.ts';
import {
  calculateMatchScore,
  evaluateHardFilters,
  filterOpenRequests,
  rankCandidates,
} from '../logic/matching.ts';
import { formatExamDateTime, isWithinDays } from '../logic/time.ts';
import {
  createInitialAlerts,
  createInitialAvailabilityWindows,
  createInitialDemoClaims,
  createInitialDemoRequests,
  DEMO_CONTACTS,
  DEMO_ORG_NAMES,
  DEMO_PROFILES,
} from './seed.ts';
import type {
  AvailabilityWindow,
  CandidateRankResult,
  Claim,
  ClaimWithVolunteer,
  ContactDetails,
  CoordinatorAuditLog,
  CoordinatorOverview,
  CreateAvailabilityInput,
  CreateRequestInput,
  ExamRequest,
  Feedback,
  HardFilterResult,
  InAppAlert,
  LoginUserInput,
  ProblemReport,
  Profile,
  PublicProfile,
  RegisterUserInput,
  ReminderPreferences,
  RequestDetail,
  RequestFilters,
  ScheduleItem,
  SubmitFeedbackInput,
  UpdateProfilePreferencesInput,
  UserRole,
} from '../types/schema.ts';

// ---------------------------------------------------------------------------
// Session & API configuration
// ---------------------------------------------------------------------------

let authToken: string | null = null;
let authProfileId: string | null = null;
let simulatedErrorFlag = false;
let apiAvailableCache: boolean | null = null;

function canAttemptApi(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return apiAvailableCache !== false;
}

export function clearAuthSession(): void {
  authToken = null;
  authProfileId = null;
}

export function setDemoSimulatedError(enabled: boolean): void {
  simulatedErrorFlag = enabled;
}

function consumeSimulatedErrorIfSet(): void {
  if (simulatedErrorFlag) {
    simulatedErrorFlag = false;
    throw new Error('Simulated network error while loading ScribeMatch data. Please click Retry.');
  }
}

class ApiFallbackSignal extends Error {
  constructor(message: string) {
    super(message);
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...init, headers });
  } catch (err) {
    apiAvailableCache = false;
    throw new ApiFallbackSignal(err instanceof Error ? err.message : 'Network unreachable');
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    apiAvailableCache = false;
    throw new ApiFallbackSignal('API returned non-JSON response');
  }

  apiAvailableCache = true;
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error ?? `Request failed with status ${res.status}`);
  }
  return data;
}

async function withApiOrLocal<T>(apiFn: () => Promise<T>, localFn: () => T): Promise<T> {
  consumeSimulatedErrorIfSet();
  if (canAttemptApi()) {
    try {
      return await apiFn();
    } catch (err) {
      if (!(err instanceof ApiFallbackSignal)) {
        throw err;
      }
    }
  }
  return localFn();
}

// ---------------------------------------------------------------------------
// Local / Fallback Store (used in Node unit tests & static CDN previews)
// ---------------------------------------------------------------------------

interface LocalStore {
  profiles: Profile[];
  contacts: Record<string, ContactDetails>;
  credentials: Record<string, { id: string; password: string }>;
  requests: ExamRequest[];
  claims: Claim[];
  alerts: InAppAlert[];
  availability: AvailabilityWindow[];
  reminderPrefs: Record<string, ReminderPreferences>;
  feedback: Feedback[];
  reports: ProblemReport[];
  auditLogs: CoordinatorAuditLog[];
}

function createFreshStore(): LocalStore {
  const credentials: Record<string, { id: string; password: string }> = {};
  for (const p of DEMO_PROFILES) {
    const email = (DEMO_CONTACTS[p.id]?.email ?? `${p.id}@scribematch.org`).toLowerCase();
    credentials[email] = { id: p.id, password: 'ScribeMatch2026!' };
  }

  return {
    profiles: DEMO_PROFILES.map((p) => ({
      ...p,
      languages: [...p.languages],
      subjects: [...p.subjects],
    })),
    contacts: Object.fromEntries(
      Object.entries(DEMO_CONTACTS).map(([k, v]) => [k, { ...v }])
    ),
    credentials,
    requests: createInitialDemoRequests().map((r) => ({ ...r })),
    claims: createInitialDemoClaims().map((c) => ({ ...c })),
    alerts: createInitialAlerts().map((a) => ({ ...a })),
    availability: createInitialAvailabilityWindows().map((w) => ({ ...w })),
    reminderPrefs: {},
    feedback: [],
    reports: [],
    auditLogs: [
      {
        id: 'aud-demo-init',
        coordinator_id: 'coord-das',
        volunteer_id: 'vol-arjun',
        volunteer_name: 'Arjun V. (Demo Volunteer)',
        coordinator_name: 'Ms. Das (Demo Coordinator)',
        action: 'verified',
        org_id: 'org-vision-demo',
        created_at: new Date().toISOString(),
      },
    ],
  };
}

let localStore: LocalStore = createFreshStore();

function toPublicProfile(profile: Profile): PublicProfile {
  return {
    id: profile.id,
    role: profile.role,
    display_name: profile.display_name,
    city: profile.city,
    languages: [...profile.languages],
    subjects: [...profile.subjects],
    education_level: profile.education_level,
    verified: profile.verified,
    org_name: profile.org_id ? DEMO_ORG_NAMES[profile.org_id] ?? null : null,
    completed_exams_count: profile.completed_exams_count,
    on_time_rate: profile.on_time_rate,
    last_matched_at: profile.last_matched_at,
  };
}

function getLocalProfile(profileId: string): Profile | null {
  return localStore.profiles.find((p) => p.id === profileId) ?? null;
}

function getLocalVolunteerAcceptedRequests(volunteerId: string): ExamRequest[] {
  const acceptedReqIds = new Set(
    localStore.claims
      .filter((c) => c.volunteer_id === volunteerId && c.status === 'accepted')
      .map((c) => c.request_id)
  );
  return localStore.requests.filter((r) => acceptedReqIds.has(r.id));
}

function resolveLocalContact(req: ExamRequest, viewerId: string): ContactDetails | null {
  if (req.status !== 'matched') {
    return null;
  }
  const accepted = localStore.claims.find(
    (c) => c.request_id === req.id && c.status === 'accepted'
  );
  if (!accepted) {
    return null;
  }
  if (viewerId === req.student_id) {
    const contact = localStore.contacts[accepted.volunteer_id];
    return contact ? { ...contact } : null;
  }
  if (viewerId === accepted.volunteer_id) {
    const contact = localStore.contacts[req.student_id];
    return contact ? { ...contact } : null;
  }
  return null;
}

function pushLocalAlert(userId: string, message: string, createdAt: string): void {
  localStore.alerts.unshift({
    id: `alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${userId}`,
    user_id: userId,
    message,
    created_at: createdAt,
    read: false,
  });
}

// ---------------------------------------------------------------------------
// Public Repository API (consumed by React UI & tests)
// ---------------------------------------------------------------------------

export async function ensureAuthSession(profileId: string): Promise<Profile | null> {
  if (canAttemptApi()) {
    try {
      const data = await apiFetch<{ token: string; profile: Profile }>('/auth/session', {
        method: 'POST',
        body: JSON.stringify({ profileId }),
      });
      authToken = data.token;
      authProfileId = data.profile.id;
      return data.profile;
    } catch (err) {
      if (!(err instanceof ApiFallbackSignal)) {
        return null;
      }
    }
  }
  const profile = getLocalProfile(profileId);
  if (profile) {
    authToken = `local-demo.${profile.id}`;
    authProfileId = profile.id;
  }
  return profile;
}

export async function registerUser(
  input: RegisterUserInput
): Promise<{ profile: Profile; token: string }> {
  return withApiOrLocal(
    async () => {
      const data = await apiFetch<{ profile: Profile; token: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      authToken = data.token;
      authProfileId = data.profile.id;
      return data;
    },
    () => {
      const email = input.email?.trim().toLowerCase();
      if (!email || !email.includes('@') || !email.includes('.')) {
        throw new Error('A valid email address is required.');
      }
      const password = input.password?.trim();
      if (!password || password.length < 8) {
        throw new Error('Password must be at least 8 characters long.');
      }
      const displayName = input.displayName?.trim();
      if (!displayName || displayName.length < 2) {
        throw new Error('Display name must be at least 2 characters.');
      }
      if (input.role !== 'student' && input.role !== 'volunteer') {
        throw new Error('Role must be student or volunteer.');
      }
      if (!input.phone?.trim() || input.phone.trim().length < 7) {
        throw new Error('A valid contact phone number is required.');
      }
      if (!input.city?.trim()) {
        throw new Error('City / Metro area is required.');
      }
      if (input.role === 'volunteer' && !input.adultConfirmed) {
        throw new Error('Volunteers must confirm they are at least 18 years old.');
      }
      if (input.role === 'student' && input.isMinorGuardian && !input.guardianName?.trim()) {
        throw new Error('Guardian full name is required for student accounts under 18.');
      }
      if (localStore.credentials[email]) {
        throw new Error('An account with this email address already exists. Please sign in.');
      }

      const id = `${input.role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const profile: Profile = {
        id,
        role: input.role,
        display_name: displayName,
        city: input.city.trim(),
        languages: input.languages?.length ? [...input.languages] : ['English'],
        subjects: input.subjects ? [...input.subjects] : [],
        education_level: input.educationLevel ?? null,
        org_id: null,
        verified: false,
        is_adult_confirmed: Boolean(input.adultConfirmed),
        is_minor_guardian_account: Boolean(input.isMinorGuardian),
        guardian_name: input.guardianName?.trim() ?? null,
        completed_exams_count: 0,
        on_time_rate: 1.0,
        last_matched_at: null,
        created_at: new Date().toISOString(),
      };
      localStore.profiles.push(profile);
      localStore.contacts[id] = {
        user_id: id,
        phone: input.phone.trim(),
        email,
      };
      localStore.credentials[email] = { id, password };
      const token = `local-demo.${id}`;
      authToken = token;
      authProfileId = id;
      return { profile, token };
    }
  );
}

export async function loginUser(
  input: LoginUserInput
): Promise<{ profile: Profile; token: string }> {
  return withApiOrLocal(
    async () => {
      const data = await apiFetch<{ profile: Profile; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      authToken = data.token;
      authProfileId = data.profile.id;
      return data;
    },
    () => {
      const email = input.email?.trim().toLowerCase();
      const password = input.password?.trim();
      if (!email || !password) {
        throw new Error('Email and password are required.');
      }
      const cred = localStore.credentials[email];
      if (!cred || cred.password !== password) {
        throw new Error('Invalid email or password.');
      }
      const profile = getLocalProfile(cred.id);
      if (!profile) {
        throw new Error('Associated profile not found.');
      }
      const token = `local-demo.${profile.id}`;
      authToken = token;
      authProfileId = profile.id;
      return { profile, token };
    }
  );
}

export async function requestAccountRecovery(
  emailInput: string
): Promise<{ message: string; recoveryToken?: string }> {
  return withApiOrLocal(
    () =>
      apiFetch<{ message: string; recoveryToken?: string }>('/auth/recover', {
        method: 'POST',
        body: JSON.stringify({ email: emailInput }),
      }),
    () => {
      const email = emailInput?.trim().toLowerCase();
      if (!email || !email.includes('@')) {
        throw new Error('A valid email address is required.');
      }
      const exists = Boolean(localStore.credentials[email]);
      return {
        message: 'If an account exists with this email, recovery instructions have been sent.',
        recoveryToken: exists
          ? `rec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
          : undefined,
      };
    }
  );
}

export async function listDemoProfiles(role?: UserRole): Promise<Profile[]> {
  return withApiOrLocal(
    () => apiFetch<Profile[]>(role ? `/profiles?role=${encodeURIComponent(role)}` : '/profiles'),
    () =>
      (role
        ? localStore.profiles.filter((p) => p.role === role)
        : localStore.profiles
      ).map((p) => ({ ...p, languages: [...p.languages], subjects: [...p.subjects] }))
  );
}

export async function getProfileById(profileId: string): Promise<Profile | null> {
  return withApiOrLocal(
    async () => {
      try {
        return await apiFetch<Profile>(`/profiles/${encodeURIComponent(profileId)}`);
      } catch (err) {
        if (err instanceof Error && err.message === 'Profile not found.') {
          return null;
        }
        throw err;
      }
    },
    () => {
      const found = getLocalProfile(profileId);
      return found ? { ...found, languages: [...found.languages], subjects: [...found.subjects] } : null;
    }
  );
}

export async function updateDemoProfileSafeguards(
  profileId: string,
  patch: Partial<Pick<Profile, 'is_minor_guardian_account' | 'guardian_name' | 'is_adult_confirmed'>>,
  requesterId: string = profileId
): Promise<Profile> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      return apiFetch<Profile>(`/profiles/${encodeURIComponent(profileId)}/safeguards`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
    },
    () => {
      if (requesterId !== profileId) {
        throw new Error('Unauthorized: you can only update your own profile safeguards.');
      }
      const profile = getLocalProfile(profileId);
      if (!profile) {
        throw new Error('Profile not found.');
      }
      if (patch.is_minor_guardian_account !== undefined) {
        profile.is_minor_guardian_account = patch.is_minor_guardian_account;
      }
      if (patch.guardian_name !== undefined) {
        profile.guardian_name = patch.guardian_name;
      }
      if (patch.is_adult_confirmed !== undefined) {
        profile.is_adult_confirmed = patch.is_adult_confirmed;
      }
      return { ...profile };
    }
  );
}

export async function updateProfilePreferences(
  profileId: string,
  input: UpdateProfilePreferencesInput,
  requesterId: string = profileId
): Promise<Profile> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      return apiFetch<Profile>(`/profiles/${encodeURIComponent(profileId)}/preferences`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      });
    },
    () => {
      if (requesterId !== profileId) {
        throw new Error('Unauthorized: you can only update your own profile preferences.');
      }
      const profile = getLocalProfile(profileId);
      if (!profile) {
        throw new Error('Profile not found.');
      }
      const cleanLanguages = Array.from(
        new Set((input.languages ?? []).map((l) => l.trim()).filter(Boolean))
      );
      if (cleanLanguages.length === 0) {
        throw new Error('Please select or enter at least one exam language.');
      }
      profile.city = input.city?.trim() || null;
      profile.languages = cleanLanguages;
      profile.subjects = Array.from(
        new Set((input.subjects ?? []).map((s) => s.trim()).filter(Boolean))
      );
      profile.education_level = input.education_level?.trim() || null;
      return { ...profile };
    }
  );
}

export async function listOpenRequests(
  filters: RequestFilters = {},
  viewerVolunteerId?: string
): Promise<
  Array<{
    request: ExamRequest;
    student: PublicProfile;
    myClaim: Claim | null;
    eligibility: HardFilterResult | null;
    matchRank: CandidateRankResult | null;
    matchesAvailability: boolean;
  }>
> {
  return withApiOrLocal(
    async () => {
      if (viewerVolunteerId && authProfileId !== viewerVolunteerId) {
        await ensureAuthSession(viewerVolunteerId);
      }
      const params = new URLSearchParams();
      if (filters.query) params.set('query', filters.query);
      if (filters.city) params.set('city', filters.city);
      if (filters.language) params.set('language', filters.language);
      if (filters.subject) params.set('subject', filters.subject);
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);
      if (filters.eligibleOnly) params.set('eligibleOnly', 'true');
      if (filters.matchesAvailabilityOnly) params.set('matchesAvailabilityOnly', 'true');
      if (filters.within72Hours) params.set('within72Hours', 'true');
      if (filters.sortBy) params.set('sortBy', filters.sortBy);
      const qs = params.toString();
      return apiFetch(`/requests/open${qs ? `?${qs}` : ''}`);
    },
    () => {
      const nowIso = new Date().toISOString();
      const openRequests = filterOpenRequests(localStore.requests, filters, nowIso);
      const viewer = viewerVolunteerId ? getLocalProfile(viewerVolunteerId) : null;
      const viewerAccepted = viewer ? getLocalVolunteerAcceptedRequests(viewer.id) : [];
      const viewerPublic = viewer ? toPublicProfile(viewer) : null;
      const viewerWindows = viewer
        ? localStore.availability.filter((w) => w.volunteer_id === viewer.id)
        : [];

      let results = openRequests.map((req) => {
        const stu = getLocalProfile(req.student_id);
        const myClaim = viewer
          ? localStore.claims.find((c) => c.request_id === req.id && c.volunteer_id === viewer.id) ??
            null
          : null;
        const eligibility = viewer
          ? evaluateHardFilters(req, viewer, viewerAccepted, nowIso)
          : null;
        const matchRank = viewerPublic
          ? calculateMatchScore(req, viewerPublic, nowIso)
          : null;
        const matchesAvailability =
          viewerPublic && viewerWindows.length > 0
            ? doesRequestMatchAvailability(req, viewerPublic, viewerWindows)
            : false;

        return {
          request: { ...req },
          student: stu
            ? toPublicProfile(stu)
            : {
                id: req.student_id,
                role: 'student' as const,
                display_name: 'Demo Student',
                city: req.venue_city,
                languages: [req.language],
                subjects: [],
                education_level: req.level,
                verified: false,
                org_name: null,
                completed_exams_count: 0,
                on_time_rate: 1,
                last_matched_at: null,
              },
          myClaim,
          eligibility,
          matchRank,
          matchesAvailability,
        };
      });

      if (viewer && filters.eligibleOnly) {
        results = results.filter((item) => item.eligibility?.eligible);
      }
      if (viewer && filters.matchesAvailabilityOnly) {
        results = results.filter((item) => item.matchesAvailability);
      }
      if (filters.sortBy === 'soonest') {
        results.sort((a, b) => Date.parse(a.request.start_at) - Date.parse(b.request.start_at));
      } else if (viewer) {
        results.sort((a, b) => {
          const aAvail = a.matchesAvailability ? 1 : 0;
          const bAvail = b.matchesAvailability ? 1 : 0;
          if (aAvail !== bAvail) return bAvail - aAvail;
          const scoreDiff = (b.matchRank?.score ?? 0) - (a.matchRank?.score ?? 0);
          if (scoreDiff !== 0) return scoreDiff;
          return Date.parse(a.request.start_at) - Date.parse(b.request.start_at);
        });
      }
      return results;
    }
  );
}

export async function listStudentRequests(
  studentId: string
): Promise<Array<{ request: ExamRequest; claims: ClaimWithVolunteer[] }>> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== studentId) {
        await ensureAuthSession(studentId);
      }
      return apiFetch(`/requests/mine?studentId=${encodeURIComponent(studentId)}`);
    },
    () => {
      const nowIso = new Date().toISOString();
      const reqs = localStore.requests
        .filter((r) => r.student_id === studentId)
        .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
      return reqs.map((req) => {
        const claimsWithVolunteers = localStore.claims
          .filter((c) => c.request_id === req.id)
          .map((claim) => {
            const vol = getLocalProfile(claim.volunteer_id);
            const pub = vol
              ? toPublicProfile(vol)
              : {
                  id: claim.volunteer_id,
                  role: 'volunteer' as const,
                  display_name: 'Demo Volunteer',
                  city: null,
                  languages: [],
                  subjects: [],
                  education_level: null,
                  verified: false,
                  org_name: null,
                  completed_exams_count: 0,
                  on_time_rate: 1,
                  last_matched_at: null,
                };
            return {
              ...claim,
              volunteer: pub,
              ranking: calculateMatchScore(req, pub, nowIso),
            };
          });
        return {
          request: { ...req },
          claims: rankCandidates(claimsWithVolunteers),
        };
      });
    }
  );
}

export async function getRequestDetail(
  requestId: string,
  viewerId: string
): Promise<RequestDetail> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== viewerId) {
        await ensureAuthSession(viewerId);
      }
      return apiFetch<RequestDetail>(`/requests/${encodeURIComponent(requestId)}`);
    },
    () => {
      const req = localStore.requests.find((r) => r.id === requestId);
      if (!req) {
        throw new Error('Exam request not found.');
      }
      const stu = getLocalProfile(req.student_id);
      const viewer = getLocalProfile(viewerId);
      if (!stu || !viewer) {
        throw new Error('Profile not found.');
      }
      const reqClaims = localStore.claims.filter((c) => c.request_id === req.id);
      const viewerHasClaim = reqClaims.some((c) => c.volunteer_id === viewerId);
      const canView =
        req.student_id === viewerId ||
        viewer.role === 'coordinator' ||
        (viewer.role === 'volunteer' && (req.status === 'open' || viewerHasClaim));
      if (!canView) {
        throw new Error('Unauthorized: you cannot view details for this request.');
      }

      const nowIso = new Date().toISOString();
      let visibleClaims: ClaimWithVolunteer[] = [];
      if (req.student_id === viewerId) {
        visibleClaims = rankCandidates(
          reqClaims.map((c) => {
            const vol = getLocalProfile(c.volunteer_id)!;
            const pub = toPublicProfile(vol);
            return { ...c, volunteer: pub, ranking: calculateMatchScore(req, pub, nowIso) };
          })
        );
      } else if (viewer.role === 'volunteer') {
        visibleClaims = reqClaims
          .filter((c) => c.volunteer_id === viewerId)
          .map((c) => {
            const pub = toPublicProfile(viewer);
            return { ...c, volunteer: pub, ranking: calculateMatchScore(req, pub, nowIso) };
          });
      }

      const myClaim =
        viewer.role === 'volunteer'
          ? reqClaims.find((c) => c.volunteer_id === viewerId) ?? null
          : null;
      const acceptedClaim = reqClaims.find((c) => c.status === 'accepted');
      const isParticipant =
        viewerId === req.student_id || (acceptedClaim && viewerId === acceptedClaim.volunteer_id);

      const myFeedback = isParticipant
        ? localStore.feedback.find((f) => f.request_id === req.id && f.from_user === viewerId) ?? null
        : null;
      const feedbackReceivedCount = localStore.feedback.filter(
        (f) => f.request_id === req.id
      ).length;

      return {
        request: { ...req },
        student: toPublicProfile(stu),
        claims: visibleClaims,
        myClaim,
        counterpartyContact: resolveLocalContact(req, viewerId),
        conflictCheck:
          viewer.role === 'volunteer'
            ? evaluateHardFilters(req, viewer, getLocalVolunteerAcceptedRequests(viewer.id), nowIso)
            : null,
        myFeedback,
        feedbackReceivedCount,
      };
    }
  );
}

export async function createRequest(
  studentId: string,
  input: CreateRequestInput
): Promise<ExamRequest> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== studentId) {
        await ensureAuthSession(studentId);
      }
      return apiFetch<ExamRequest>('/requests', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    () => {
      const stu = getLocalProfile(studentId);
      if (!stu || stu.role !== 'student') {
        throw new Error('Only student or guardian accounts can create exam requests.');
      }
      const startDate = new Date(`${input.date}T${input.start_time}:00`);
      const endDate = new Date(`${input.date}T${input.end_time}:00`);
      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
        throw new Error('Exam end time must be after start time.');
      }

      const nowIso = new Date().toISOString();
      const created: ExamRequest = {
        id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        student_id: studentId,
        exam_name: input.exam_name.trim(),
        subject: input.subject.trim(),
        language: input.language.trim(),
        level: input.level.trim() || null,
        start_at: startDate.toISOString(),
        end_at: endDate.toISOString(),
        venue_name: input.venue_name.trim(),
        venue_city: input.venue_city.trim(),
        notes: input.notes.trim() || null,
        eligibility_note: input.eligibility_note.trim() || null,
        guardian_managed: input.guardian_managed,
        status: 'open',
        cancel_reason: null,
        created_at: nowIso,
      };
      localStore.requests.push(created);

      const { dateLabel, timeRangeLabel } = formatExamDateTime(created.start_at, created.end_at);
      for (const vol of localStore.profiles.filter((p) => p.role === 'volunteer')) {
        if (!vol.languages.some((l) => l.toLowerCase() === created.language.toLowerCase())) {
          continue;
        }
        if (checkVolunteerClaimConflict(created, getLocalVolunteerAcceptedRequests(vol.id))) {
          continue;
        }
        const wins = localStore.availability.filter(
          (w) => w.volunteer_id === vol.id && w.notify_matching
        );
        if (wins.length > 0 && doesRequestMatchAvailability(created, toPublicProfile(vol), wins)) {
          pushLocalAlert(
            vol.id,
            `Matching request in your availability window: "${created.exam_name}" (${created.subject}, ${dateLabel} · ${timeRangeLabel}, ${created.venue_city}).`,
            nowIso
          );
        }
      }
      return created;
    }
  );
}

export async function cancelRequest(
  requestId: string,
  studentId: string,
  reason: string
): Promise<ExamRequest> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== studentId) {
        await ensureAuthSession(studentId);
      }
      return apiFetch<ExamRequest>(`/requests/${encodeURIComponent(requestId)}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    },
    () => {
      const err = validateWithdrawReason(reason);
      if (err) throw new Error(err);
      const req = localStore.requests.find((r) => r.id === requestId);
      if (!req) throw new Error('Exam request not found.');
      if (req.student_id !== studentId) {
        throw new Error('Only the requesting student or guardian can cancel this request.');
      }
      if (req.status === 'cancelled' || req.status === 'completed') {
        throw new Error(`Cannot cancel a request that is already ${req.status}.`);
      }
      const nowIso = new Date().toISOString();
      req.status = 'cancelled';
      req.cancel_reason = reason.trim();
      for (const c of localStore.claims) {
        if (
          c.request_id === requestId &&
          (c.status === 'accepted' || c.status === 'standby' || c.status === 'pending')
        ) {
          c.status = 'declined';
          c.decided_at = nowIso;
          pushLocalAlert(
            c.volunteer_id,
            `Exam request "${req.exam_name}" was cancelled by the student/guardian (${req.cancel_reason}).`,
            nowIso
          );
        }
      }
      return { ...req };
    }
  );
}

export async function claimRequest(
  requestId: string,
  volunteerId: string,
  eligibilityConfirmed: boolean
): Promise<Claim> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== volunteerId) {
        await ensureAuthSession(volunteerId);
      }
      return apiFetch<Claim>(`/requests/${encodeURIComponent(requestId)}/claims`, {
        method: 'POST',
        body: JSON.stringify({ eligibilityConfirmed }),
      });
    },
    () => {
      const vol = getLocalProfile(volunteerId);
      if (!vol || vol.role !== 'volunteer') {
        throw new Error('Only volunteer accounts can claim exam requests.');
      }
      if (!vol.is_adult_confirmed) {
        throw new Error('Volunteer 18+ safeguard confirmation is required.');
      }
      if (!eligibilityConfirmed) {
        throw new Error('Please confirm you meet the exam eligibility rules before submitting a claim.');
      }
      const req = localStore.requests.find((r) => r.id === requestId);
      if (!req) throw new Error('Exam request not found.');
      if (
        localStore.claims.some((c) => c.request_id === requestId && c.volunteer_id === volunteerId)
      ) {
        throw new Error('You have already submitted a claim for this exam request.');
      }
      const nowIso = new Date().toISOString();
      const filterResult = evaluateHardFilters(
        req,
        vol,
        getLocalVolunteerAcceptedRequests(volunteerId),
        nowIso
      );
      if (!filterResult.eligible) {
        throw new Error(filterResult.reasons[0] ?? 'Not eligible to claim this request.');
      }
      const claim: Claim = {
        id: `claim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        request_id: requestId,
        volunteer_id: volunteerId,
        status: 'pending',
        eligibility_confirmed: true,
        withdraw_reason: null,
        created_at: nowIso,
        decided_at: null,
      };
      localStore.claims.push(claim);
      return claim;
    }
  );
}

export async function acceptClaim(
  claimId: string,
  studentId: string
): Promise<{ request: ExamRequest; contact: ContactDetails | null }> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== studentId) {
        await ensureAuthSession(studentId);
      }
      return apiFetch<{ request: ExamRequest; contact: ContactDetails | null }>(
        `/claims/${encodeURIComponent(claimId)}/accept`,
        { method: 'POST' }
      );
    },
    () => {
      const target = localStore.claims.find((c) => c.id === claimId);
      if (!target) throw new Error('Claim not found.');
      const req = localStore.requests.find((r) => r.id === target.request_id);
      if (!req) throw new Error('Exam request not found.');
      if (req.student_id !== studentId) {
        throw new Error('Only the requesting student or guardian can accept this claim.');
      }
      if (req.status !== 'open') {
        throw new Error('This exam request is no longer open for new matches.');
      }
      const conflict = checkVolunteerClaimConflict(
        req,
        getLocalVolunteerAcceptedRequests(target.volunteer_id)
      );
      if (conflict) {
        throw new Error(
          `Cannot accept this claim because the volunteer now has an overlapping accepted exam ("${conflict.exam_name}").`
        );
      }
      const nowIso = new Date().toISOString();
      const reqClaims = localStore.claims.filter((c) => c.request_id === req.id);
      const { updatedRequest, updatedClaims } = applyAcceptClaimTransition(
        req,
        reqClaims,
        claimId,
        nowIso
      );
      localStore.requests = localStore.requests.map((r) =>
        r.id === updatedRequest.id ? updatedRequest : r
      );
      const updatedMap = new Map(updatedClaims.map((c) => [c.id, c]));
      localStore.claims = localStore.claims.map((c) => updatedMap.get(c.id) ?? c);

      const vol = getLocalProfile(target.volunteer_id);
      if (vol) vol.last_matched_at = nowIso;

      pushLocalAlert(
        target.volunteer_id,
        `Your claim for "${req.exam_name}" was accepted! Contact details are now visible on your match schedule.`,
        nowIso
      );
      const standby = updatedClaims.find((c) => c.status === 'standby');
      if (standby) {
        pushLocalAlert(
          standby.volunteer_id,
          `You are marked as Standby backup for "${req.exam_name}". We will alert you if the primary scribe withdraws.`,
          nowIso
        );
      }

      return {
        request: updatedRequest,
        contact: resolveLocalContact(updatedRequest, studentId),
      };
    }
  );
}

export async function declineClaim(claimId: string, studentId: string): Promise<Claim> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== studentId) {
        await ensureAuthSession(studentId);
      }
      return apiFetch<Claim>(`/claims/${encodeURIComponent(claimId)}/decline`, {
        method: 'POST',
      });
    },
    () => {
      const claim = localStore.claims.find((c) => c.id === claimId);
      if (!claim) throw new Error('Claim not found.');
      const req = localStore.requests.find((r) => r.id === claim.request_id);
      if (!req || req.student_id !== studentId) {
        throw new Error('Only the requesting student or guardian can decline this claim.');
      }
      if (claim.status !== 'pending' && claim.status !== 'standby') {
        throw new Error(`Cannot decline a claim with status "${claim.status}".`);
      }
      claim.status = 'declined';
      claim.decided_at = new Date().toISOString();
      return { ...claim };
    }
  );
}

export async function withdrawClaim(
  claimId: string,
  volunteerId: string,
  reason: string
): Promise<ExamRequest> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== volunteerId) {
        await ensureAuthSession(volunteerId);
      }
      return apiFetch<ExamRequest>(`/claims/${encodeURIComponent(claimId)}/withdraw`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    },
    () => {
      const err = validateWithdrawReason(reason);
      if (err) throw new Error(err);
      const target = localStore.claims.find((c) => c.id === claimId);
      if (!target) throw new Error('Claim not found.');
      if (target.volunteer_id !== volunteerId) {
        throw new Error('You can only withdraw your own claim.');
      }
      const req = localStore.requests.find((r) => r.id === target.request_id);
      if (!req) throw new Error('Exam request not found.');
      const nowIso = new Date().toISOString();
      const reqClaims = localStore.claims.filter((c) => c.request_id === req.id);
      const {
        updatedRequest,
        updatedClaims,
        promotedStandbyClaim,
        standbyVolunteerIdsToAlert,
      } = applyWithdrawClaimTransition(req, reqClaims, claimId, reason, nowIso, (standbyVolId) => {
        return checkVolunteerClaimConflict(req, getLocalVolunteerAcceptedRequests(standbyVolId)) === null;
      });
      localStore.requests = localStore.requests.map((r) =>
        r.id === updatedRequest.id ? updatedRequest : r
      );
      const updatedMap = new Map(updatedClaims.map((c) => [c.id, c]));
      localStore.claims = localStore.claims.map((c) => updatedMap.get(c.id) ?? c);

      if (target.status === 'accepted') {
        if (promotedStandbyClaim) {
          const promotedVol = getLocalProfile(promotedStandbyClaim.volunteer_id);
          if (promotedVol) promotedVol.last_matched_at = nowIso;
          pushLocalAlert(
            req.student_id,
            `Your primary scribe withdrew from "${req.exam_name}" (${reason.trim()}). Standby scribe ${
              promotedVol?.display_name ?? 'backup volunteer'
            } was automatically promoted to accepted!`,
            nowIso
          );
          pushLocalAlert(
            promotedStandbyClaim.volunteer_id,
            `Promoted from standby: You are now the confirmed scribe for "${req.exam_name}". Contact details are visible in My Schedule.`,
            nowIso
          );
        } else {
          pushLocalAlert(
            req.student_id,
            `Your matched scribe withdrew from "${req.exam_name}" (${reason.trim()}). The request has been re-opened.`,
            nowIso
          );
          for (const standbyId of standbyVolunteerIdsToAlert) {
            pushLocalAlert(
              standbyId,
              `Backup notice: The primary scribe withdrew from "${req.exam_name}", but it overlaps another slot you hold.`,
              nowIso
            );
          }
        }
      }

      return updatedRequest;
    }
  );
}

export async function markRequestCompleted(
  requestId: string,
  userId: string
): Promise<ExamRequest> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== userId) {
        await ensureAuthSession(userId);
      }
      return apiFetch<ExamRequest>(`/requests/${encodeURIComponent(requestId)}/complete`, {
        method: 'POST',
      });
    },
    () => {
      const req = localStore.requests.find((r) => r.id === requestId);
      if (!req) throw new Error('Exam request not found.');
      const accepted = localStore.claims.find(
        (c) => c.request_id === req.id && c.status === 'accepted'
      );
      if (userId !== req.student_id && userId !== accepted?.volunteer_id) {
        throw new Error('Only the matched student or accepted scribe can mark this exam completed.');
      }
      if (req.status !== 'matched') {
        throw new Error(`Only matched requests can be marked completed (current status: ${req.status}).`);
      }
      req.status = 'completed';
      if (accepted) {
        const vol = getLocalProfile(accepted.volunteer_id);
        if (vol) vol.completed_exams_count += 1;
      }
      return { ...req };
    }
  );
}

export async function submitFeedback(
  requestId: string,
  fromUserId: string,
  input: SubmitFeedbackInput
): Promise<Feedback> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== fromUserId) {
        await ensureAuthSession(fromUserId);
      }
      return apiFetch<Feedback>(`/requests/${encodeURIComponent(requestId)}/feedback`, {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    () => {
      const req = localStore.requests.find((r) => r.id === requestId);
      if (!req) throw new Error('Exam request not found.');
      if (req.status !== 'completed') {
        throw new Error('Feedback can only be submitted after the exam is marked completed.');
      }
      const accepted = localStore.claims.find(
        (c) => c.request_id === req.id && c.status === 'accepted'
      );
      if (fromUserId !== req.student_id && fromUserId !== accepted?.volunteer_id) {
        throw new Error('Only the matched student or volunteer can submit feedback for this exam.');
      }
      if (
        localStore.feedback.some((f) => f.request_id === requestId && f.from_user === fromUserId)
      ) {
        throw new Error('You have already submitted feedback for this exam.');
      }
      const fb: Feedback = {
        id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        request_id: requestId,
        from_user: fromUserId,
        on_time: input.on_time,
        followed_instructions: input.followed_instructions,
        would_work_again: input.would_work_again,
        created_at: new Date().toISOString(),
      };
      localStore.feedback.push(fb);
      if (fromUserId === req.student_id && accepted) {
        const vol = getLocalProfile(accepted.volunteer_id);
        if (vol) {
          vol.on_time_rate = input.on_time
            ? Math.min(1, Number(((vol.on_time_rate * 4 + 1) / 5).toFixed(2)))
            : Math.max(0, Number(((vol.on_time_rate * 4) / 5).toFixed(2)));
        }
      }
      return fb;
    }
  );
}

export async function getMySchedule(
  userId: string,
  role: 'student' | 'volunteer',
  requesterId: string = userId
): Promise<ScheduleItem[]> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      return apiFetch<ScheduleItem[]>(
        `/schedule?userId=${encodeURIComponent(userId)}&role=${encodeURIComponent(role)}`
      );
    },
    () => {
      if (requesterId !== userId) {
        throw new Error('Unauthorized: you can only read your own schedule.');
      }
      const nowIso = new Date().toISOString();
      if (role === 'student') {
        return localStore.requests
          .filter((r) => r.student_id === userId && r.status !== 'cancelled')
          .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at))
          .map((req) => {
            const accepted =
              localStore.claims.find((c) => c.request_id === req.id && c.status === 'accepted') ??
              null;
            const vol = accepted ? getLocalProfile(accepted.volunteer_id) : null;
            return {
              request: { ...req },
              claim: accepted,
              counterpartyName: vol ? vol.display_name : 'Awaiting matched scribe',
              counterpartyContact: resolveLocalContact(req, userId),
              isUpcomingSoon: isWithinDays(req.start_at, 7, nowIso),
            };
          });
      }
      const items: ScheduleItem[] = [];
      for (const claim of localStore.claims.filter(
        (c) => c.volunteer_id === userId && c.status !== 'withdrawn'
      )) {
        const req = localStore.requests.find((r) => r.id === claim.request_id);
        if (!req) continue;
        const student = getLocalProfile(req.student_id);
        items.push({
          request: { ...req },
          claim,
          counterpartyName: student ? student.display_name : 'Demo Student',
          counterpartyContact: resolveLocalContact(req, userId),
          isUpcomingSoon: isWithinDays(req.start_at, 7, nowIso),
        });
      }
      return items.sort(
        (a, b) => Date.parse(a.request.start_at) - Date.parse(b.request.start_at)
      );
    }
  );
}

export async function listMyAlerts(
  userId: string,
  requesterId: string = userId
): Promise<InAppAlert[]> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      return apiFetch<InAppAlert[]>(`/alerts?userId=${encodeURIComponent(userId)}`);
    },
    () => {
      if (requesterId !== userId) {
        throw new Error('Unauthorized: you can only read your own alerts.');
      }
      return localStore.alerts
        .filter((a) => a.user_id === userId)
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    }
  );
}

export async function dismissAlert(alertId: string, requesterId?: string): Promise<void> {
  return withApiOrLocal(
    async () => {
      if (requesterId && authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      await apiFetch(`/alerts/${encodeURIComponent(alertId)}/dismiss`, { method: 'POST' });
    },
    () => {
      const existing = localStore.alerts.find((a) => a.id === alertId);
      if (existing && requesterId && existing.user_id !== requesterId) {
        throw new Error('Unauthorized: you can only dismiss your own alerts.');
      }
      localStore.alerts = localStore.alerts.filter((a) => a.id !== alertId);
    }
  );
}

export async function dismissAllAlerts(
  userId: string,
  requesterId: string = userId
): Promise<{ dismissedCount: number }> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      return apiFetch<{ dismissedCount: number }>('/alerts/dismiss-all', {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
    },
    () => {
      if (requesterId !== userId) {
        throw new Error('Unauthorized: you can only dismiss your own alerts.');
      }
      const before = localStore.alerts.length;
      localStore.alerts = localStore.alerts.filter((a) => a.user_id !== userId);
      return { dismissedCount: before - localStore.alerts.length };
    }
  );
}

export async function reportProblem(input: {
  request_id: string;
  reported_by_id: string;
  category: ProblemReport['category'];
  details: string;
}): Promise<ProblemReport> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== input.reported_by_id) {
        await ensureAuthSession(input.reported_by_id);
      }
      return apiFetch<ProblemReport>('/reports', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    () => {
      const trimmed = input.details.trim();
      if (!trimmed || trimmed.length < 10) {
        throw new Error('Please describe the issue in at least 10 characters so it can be reviewed.');
      }
      if (!localStore.requests.some((r) => r.id === input.request_id)) {
        throw new Error('Exam request not found.');
      }
      const report: ProblemReport = {
        id: `report-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        request_id: input.request_id,
        reported_by_id: input.reported_by_id,
        category: input.category,
        details: trimmed,
        created_at: new Date().toISOString(),
      };
      localStore.reports.unshift(report);
      return report;
    }
  );
}

export async function getCoordinatorOverview(
  coordinatorId: string
): Promise<CoordinatorOverview> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== coordinatorId) {
        await ensureAuthSession(coordinatorId);
      }
      return apiFetch<CoordinatorOverview>('/coordinator/overview');
    },
    () => {
      const coord = getLocalProfile(coordinatorId);
      if (!coord || coord.role !== 'coordinator') {
        throw new Error('Coordinator profile not found or unauthorized.');
      }
      const orgName = coord.org_id
        ? DEMO_ORG_NAMES[coord.org_id] ?? 'Partner Organization (Demo)'
        : 'Partner Organization (Demo)';
      const volunteers = localStore.profiles
        .filter((p) => p.role === 'volunteer')
        .sort((a, b) => Number(a.verified) - Number(b.verified) || a.display_name.localeCompare(b.display_name));

      const nowMs = Date.now();
      const unfilledRequests = localStore.requests
        .filter((r) => r.status === 'open' || r.status === 'unfilled')
        .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at))
        .map((req) => {
          const stu = getLocalProfile(req.student_id);
          const pendingClaimsCount = localStore.claims.filter(
            (c) => c.request_id === req.id && c.status === 'pending'
          ).length;
          return {
            request: { ...req },
            studentName: stu?.display_name ?? 'Demo Student',
            pendingClaimsCount,
            hoursUntilExam: Math.round((Date.parse(req.start_at) - nowMs) / (1000 * 60 * 60)),
          };
        });

      const recentReports = localStore.reports.map((r) => ({
        ...r,
        examName: localStore.requests.find((req) => req.id === r.request_id)?.exam_name ?? 'Unknown request',
        reporterName: getLocalProfile(r.reported_by_id)?.display_name ?? 'Demo user',
      }));

      return {
        coordinator: { ...coord },
        orgName,
        volunteers,
        unfilledRequests,
        recentReports,
      };
    }
  );
}

export async function setVolunteerVerification(
  volunteerId: string,
  coordinatorId: string,
  verified: boolean
): Promise<Profile> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== coordinatorId) {
        await ensureAuthSession(coordinatorId);
      }
      return apiFetch<Profile>(
        `/coordinator/volunteers/${encodeURIComponent(volunteerId)}/verification`,
        {
          method: 'PATCH',
          body: JSON.stringify({ verified }),
        }
      );
    },
    () => {
      const coord = getLocalProfile(coordinatorId);
      if (!coord || coord.role !== 'coordinator') {
        throw new Error('Only coordinators can verify volunteer scribes.');
      }
      const vol = getLocalProfile(volunteerId);
      if (!vol || vol.role !== 'volunteer') {
        throw new Error('Volunteer profile not found.');
      }
      vol.verified = verified;
      vol.org_id = verified ? coord.org_id ?? 'org-vision-demo' : null;
      const orgName = coord.org_id
        ? DEMO_ORG_NAMES[coord.org_id] ?? 'Partner Organization (Demo)'
        : 'Partner Organization (Demo)';
      const nowIso = new Date().toISOString();
      localStore.auditLogs.unshift({
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        coordinator_id: coordinatorId,
        volunteer_id: volunteerId,
        volunteer_name: vol.display_name,
        coordinator_name: coord.display_name,
        action: verified ? 'verified' : 'revoked',
        org_id: coord.org_id,
        created_at: nowIso,
      });
      pushLocalAlert(
        volunteerId,
        verified
          ? `Your volunteer profile was verified by ${orgName}.`
          : `Your organization verification from ${orgName} was removed.`,
        nowIso
      );
      return { ...vol };
    }
  );
}

export async function listCoordinatorAuditLogs(
  coordinatorId: string
): Promise<CoordinatorAuditLog[]> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== coordinatorId) {
        await ensureAuthSession(coordinatorId);
      }
      return apiFetch<CoordinatorAuditLog[]>('/coordinator/audit-logs');
    },
    () => {
      const coord = getLocalProfile(coordinatorId);
      if (!coord || coord.role !== 'coordinator') {
        throw new Error('Unauthorized: only coordinators can view audit logs.');
      }
      return [...localStore.auditLogs];
    }
  );
}

export async function listAvailabilityWindows(
  volunteerId: string,
  requesterId: string = volunteerId
): Promise<AvailabilityWindow[]> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      return apiFetch<AvailabilityWindow[]>(
        `/availability?volunteerId=${encodeURIComponent(volunteerId)}`
      );
    },
    () => {
      if (requesterId !== volunteerId) {
        throw new Error('Unauthorized: you can only view your own availability windows.');
      }
      return localStore.availability.filter((w) => w.volunteer_id === volunteerId);
    }
  );
}

export async function createAvailabilityWindow(
  volunteerId: string,
  input: CreateAvailabilityInput
): Promise<AvailabilityWindow> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== volunteerId) {
        await ensureAuthSession(volunteerId);
      }
      return apiFetch<AvailabilityWindow>('/availability', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    },
    () => {
      const vol = getLocalProfile(volunteerId);
      if (!vol || vol.role !== 'volunteer') {
        throw new Error('Only volunteer accounts can save availability windows.');
      }
      const errs = validateAvailabilityWindowInput(input);
      if (errs.start_time || errs.end_time) {
        throw new Error(errs.end_time ?? errs.start_time ?? 'Invalid window.');
      }
      const created: AvailabilityWindow = {
        id: `avail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        volunteer_id: volunteerId,
        day_of_week: input.day_of_week,
        start_time: input.start_time,
        end_time: input.end_time,
        city: input.city.trim() || null,
        notify_matching: input.notify_matching,
        created_at: new Date().toISOString(),
      };
      localStore.availability.unshift(created);
      return created;
    }
  );
}

export async function setAvailabilityWindowNotify(
  windowId: string,
  volunteerId: string,
  notifyMatching: boolean
): Promise<AvailabilityWindow> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== volunteerId) {
        await ensureAuthSession(volunteerId);
      }
      return apiFetch<AvailabilityWindow>(`/availability/${encodeURIComponent(windowId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ notify_matching: notifyMatching }),
      });
    },
    () => {
      const win = localStore.availability.find((w) => w.id === windowId);
      if (!win) throw new Error('Availability window not found.');
      if (win.volunteer_id !== volunteerId) {
        throw new Error('Unauthorized: you can only update your own availability windows.');
      }
      win.notify_matching = notifyMatching;
      return { ...win };
    }
  );
}

export async function deleteAvailabilityWindow(
  windowId: string,
  volunteerId: string
): Promise<void> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== volunteerId) {
        await ensureAuthSession(volunteerId);
      }
      await apiFetch(`/availability/${encodeURIComponent(windowId)}`, {
        method: 'DELETE',
      });
    },
    () => {
      const win = localStore.availability.find((w) => w.id === windowId);
      if (!win) throw new Error('Availability window not found.');
      if (win.volunteer_id !== volunteerId) {
        throw new Error('Unauthorized: you can only delete your own availability windows.');
      }
      localStore.availability = localStore.availability.filter((w) => w.id !== windowId);
    }
  );
}

export async function getReminderPreferences(
  userId: string,
  requesterId: string = userId
): Promise<ReminderPreferences> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      return apiFetch<ReminderPreferences>(
        `/reminders/preferences?userId=${encodeURIComponent(userId)}`
      );
    },
    () => {
      if (requesterId !== userId) {
        throw new Error('Unauthorized: you can only read your own reminder preferences.');
      }
      const existing = localStore.reminderPrefs[userId];
      if (existing) return { ...existing };
      const fresh: ReminderPreferences = {
        user_id: userId,
        in_app_enabled: true,
        email_opt_in: false,
        updated_at: new Date().toISOString(),
      };
      localStore.reminderPrefs[userId] = fresh;
      return { ...fresh };
    }
  );
}

export async function updateReminderPreferences(
  userId: string,
  emailOptIn: boolean,
  requesterId: string = userId
): Promise<ReminderPreferences> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      return apiFetch<ReminderPreferences>('/reminders/preferences', {
        method: 'PUT',
        body: JSON.stringify({ email_opt_in: emailOptIn }),
      });
    },
    () => {
      if (requesterId !== userId) {
        throw new Error('Unauthorized: you can only update your own reminder preferences.');
      }
      const updated: ReminderPreferences = {
        user_id: userId,
        in_app_enabled: true,
        email_opt_in: emailOptIn,
        updated_at: new Date().toISOString(),
      };
      localStore.reminderPrefs[userId] = updated;
      return { ...updated };
    }
  );
}

export async function deleteAccountAndData(
  userId: string,
  requesterId: string = userId
): Promise<{ deletedProfileId: string; remainingProfilesCount: number }> {
  return withApiOrLocal(
    async () => {
      if (authProfileId !== requesterId) {
        await ensureAuthSession(requesterId);
      }
      const res = await apiFetch<{ deletedProfileId: string; remainingProfilesCount: number }>(
        `/profiles/${encodeURIComponent(userId)}`,
        { method: 'DELETE' }
      );
      if (authProfileId === userId) {
        clearAuthSession();
      }
      return res;
    },
    () => {
      if (requesterId !== userId) {
        throw new Error('Unauthorized: you can only delete your own account and data.');
      }
      const profile = getLocalProfile(userId);
      if (!profile) {
        throw new Error('Profile not found.');
      }
      const nowIso = new Date().toISOString();
      if (profile.role === 'student') {
        const owned = localStore.requests.filter((r) => r.student_id === userId);
        const ownedIds = new Set(owned.map((r) => r.id));
        for (const r of owned) {
          for (const c of localStore.claims) {
            if (
              c.request_id === r.id &&
              (c.status === 'accepted' || c.status === 'standby' || c.status === 'pending')
            ) {
              pushLocalAlert(
                c.volunteer_id,
                `The exam request "${r.exam_name}" was removed after the student deleted their account.`,
                nowIso
              );
            }
          }
        }
        localStore.requests = localStore.requests.filter((r) => !ownedIds.has(r.id));
        localStore.claims = localStore.claims.filter((c) => !ownedIds.has(c.request_id));
      } else if (profile.role === 'volunteer') {
        const acceptedClaims = localStore.claims.filter(
          (c) => c.volunteer_id === userId && c.status === 'accepted'
        );
        for (const claim of acceptedClaims) {
          const req = localStore.requests.find(
            (r) => r.id === claim.request_id && r.status === 'matched'
          );
          if (!req) continue;
          const reqClaims = localStore.claims.filter((c) => c.request_id === req.id);
          const { updatedRequest, updatedClaims, promotedStandbyClaim } =
            applyWithdrawClaimTransition(
              req,
              reqClaims,
              claim.id,
              'Volunteer deleted their account',
              nowIso,
              (standbyVolId) =>
                checkVolunteerClaimConflict(req, getLocalVolunteerAcceptedRequests(standbyVolId)) ===
                null
            );
          localStore.requests = localStore.requests.map((r) =>
            r.id === updatedRequest.id ? updatedRequest : r
          );
          const updatedMap = new Map(updatedClaims.map((c) => [c.id, c]));
          localStore.claims = localStore.claims.map((c) => updatedMap.get(c.id) ?? c);
          if (promotedStandbyClaim) {
            const promotedVol = getLocalProfile(promotedStandbyClaim.volunteer_id);
            pushLocalAlert(
              req.student_id,
              `Your matched scribe deleted their account. Standby scribe ${
                promotedVol?.display_name ?? 'backup volunteer'
              } was automatically promoted to accepted for "${req.exam_name}".`,
              nowIso
            );
            pushLocalAlert(
              promotedStandbyClaim.volunteer_id,
              `Promoted from standby: You are now the confirmed scribe for "${req.exam_name}".`,
              nowIso
            );
          } else {
            pushLocalAlert(
              req.student_id,
              `Your matched scribe deleted their account. "${req.exam_name}" has been re-opened to volunteers.`,
              nowIso
            );
          }
        }
        localStore.claims = localStore.claims.filter((c) => c.volunteer_id !== userId);
      }

      delete localStore.contacts[userId];
      for (const [email, cred] of Object.entries(localStore.credentials)) {
        if (cred.id === userId) delete localStore.credentials[email];
      }
      localStore.availability = localStore.availability.filter((w) => w.volunteer_id !== userId);
      localStore.alerts = localStore.alerts.filter((a) => a.user_id !== userId);
      delete localStore.reminderPrefs[userId];
      localStore.profiles = localStore.profiles.filter((p) => p.id !== userId);
      if (authProfileId === userId) {
        clearAuthSession();
      }
      return {
        deletedProfileId: userId,
        remainingProfilesCount: localStore.profiles.length,
      };
    }
  );
}

export async function resetDemoStore(): Promise<void> {
  return withApiOrLocal(
    async () => {
      await apiFetch('/demo/reset', { method: 'POST' });
    },
    () => {
      localStore = createFreshStore();
      clearAuthSession();
    }
  );
}
