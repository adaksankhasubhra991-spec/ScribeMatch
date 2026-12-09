import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  doesRequestMatchAvailability,
  validateAvailabilityWindowInput,
} from '../src/logic/availability.ts';
import {
  applyAcceptClaimTransition,
  applyWithdrawClaimTransition,
  checkVolunteerClaimConflict,
  validateWithdrawReason,
} from '../src/logic/claims.ts';
import {
  calculateMatchScore,
  evaluateHardFilters,
  filterOpenRequests,
  rankCandidates,
} from '../src/logic/matching.ts';
import { formatExamDateTime, isWithinDays } from '../src/logic/time.ts';
import {
  createInitialAlerts,
  createInitialAvailabilityWindows,
  createInitialDemoClaims,
  createInitialDemoRequests,
  DEMO_CONTACTS,
  DEMO_ORG_NAMES,
  DEMO_PROFILES,
} from '../src/data/seed.ts';
import {
  hashAndEncodePassword,
  signSessionToken,
  verifyEncodedPassword,
} from './auth.ts';
import type {
  AvailabilityDay,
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
  RequestStatus,
  ScheduleItem,
  SubmitFeedbackInput,
  UpdateProfilePreferencesInput,
  UserRole,
} from '../src/types/schema.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface ProfileRow {
  id: string;
  role: string;
  display_name: string;
  city: string | null;
  languages_json: string;
  subjects_json: string;
  education_level: string | null;
  org_id: string | null;
  verified: number;
  is_minor_guardian_account: number;
  guardian_name: string | null;
  adult_confirmed: number;
  completed_exams_count: number;
  on_time_rate: number;
  last_matched_at: string | null;
  created_at: string;
}

interface RequestRow {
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
  guardian_managed: number;
  status: string;
  cancel_reason: string | null;
  created_at: string;
}

interface ClaimRow {
  id: string;
  request_id: string;
  volunteer_id: string;
  status: string;
  eligibility_confirmed: number;
  withdraw_reason: string | null;
  created_at: string;
  decided_at: string | null;
}

interface AvailabilityRow {
  id: string;
  volunteer_id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  city: string | null;
  notify_matching: number;
  created_at: string;
}

interface ReminderRow {
  user_id: string;
  in_app_enabled: number;
  email_opt_in: number;
  updated_at: string;
}

interface AlertRow {
  id: string;
  user_id: string;
  message: string;
  created_at: string;
  read: number;
}

interface ReportRow {
  id: string;
  request_id: string;
  reported_by_id: string;
  category: string;
  details: string;
  created_at: string;
}

interface FeedbackRow {
  id: string;
  request_id: string;
  from_user: string;
  on_time: number;
  followed_instructions: number;
  would_work_again: number;
  created_at: string;
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    role: row.role as UserRole,
    display_name: row.display_name,
    city: row.city,
    languages: JSON.parse(row.languages_json) as string[],
    subjects: JSON.parse(row.subjects_json) as string[],
    education_level: row.education_level,
    org_id: row.org_id,
    verified: Boolean(row.verified),
    is_minor_guardian_account: Boolean(row.is_minor_guardian_account),
    guardian_name: row.guardian_name,
    is_adult_confirmed: Boolean(row.adult_confirmed),
    completed_exams_count: row.completed_exams_count,
    on_time_rate: row.on_time_rate,
    last_matched_at: row.last_matched_at,
    created_at: row.created_at,
  };
}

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

function mapRequest(row: RequestRow): ExamRequest {
  return {
    id: row.id,
    student_id: row.student_id,
    exam_name: row.exam_name,
    subject: row.subject,
    language: row.language,
    level: row.level,
    start_at: row.start_at,
    end_at: row.end_at,
    venue_name: row.venue_name,
    venue_city: row.venue_city,
    notes: row.notes,
    eligibility_note: row.eligibility_note,
    guardian_managed: Boolean(row.guardian_managed),
    status: row.status as RequestStatus,
    cancel_reason: row.cancel_reason,
    created_at: row.created_at,
  };
}

function mapClaim(row: ClaimRow): Claim {
  return {
    id: row.id,
    request_id: row.request_id,
    volunteer_id: row.volunteer_id,
    status: row.status as Claim['status'],
    eligibility_confirmed: Boolean(row.eligibility_confirmed),
    withdraw_reason: row.withdraw_reason,
    created_at: row.created_at,
    decided_at: row.decided_at,
  };
}

function mapAvailability(row: AvailabilityRow): AvailabilityWindow {
  return {
    id: row.id,
    volunteer_id: row.volunteer_id,
    day_of_week: row.day_of_week as AvailabilityDay,
    start_time: row.start_time,
    end_time: row.end_time,
    city: row.city,
    notify_matching: Boolean(row.notify_matching),
    created_at: row.created_at,
  };
}

export class ScribeMatchDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string = path.resolve(process.cwd(), 'data', 'scribematch.sqlite')) {
    if (dbPath !== ':memory:') {
      const dir = path.dirname(dbPath);
      fs.mkdirSync(dir, { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    if (dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.initSchema();
    this.seedIfEmpty();
    this.ensureUsersSeeded();
  }

  private initSchema(): void {
    this.db.exec(`
      create table if not exists profiles (
        id text primary key,
        role text not null check (role in ('student', 'volunteer', 'coordinator')),
        display_name text not null,
        city text,
        languages_json text not null default '[]',
        subjects_json text not null default '[]',
        education_level text,
        org_id text,
        verified integer not null default 0,
        is_minor_guardian_account integer not null default 0,
        guardian_name text,
        adult_confirmed integer not null default 0,
        completed_exams_count integer not null default 0,
        on_time_rate real not null default 1.0,
        last_matched_at text,
        created_at text not null
      );

      create table if not exists users (
        id text primary key references profiles(id) on delete cascade,
        email text not null unique,
        password_hash text not null,
        role text not null check (role in ('student', 'volunteer', 'coordinator')),
        created_at text not null
      );

      create table if not exists coordinator_audit_logs (
        id text primary key,
        coordinator_id text not null references profiles(id) on delete cascade,
        target_user_id text not null references profiles(id) on delete cascade,
        action text not null,
        previous_status text,
        new_status text,
        reason text not null,
        created_at text not null
      );

      create table if not exists account_recovery_requests (
        id text primary key,
        email text not null,
        token text not null,
        created_at text not null,
        expires_at text not null
      );

      create table if not exists contact_details (
        user_id text primary key references profiles(id) on delete cascade,
        phone text,
        email text
      );

      create table if not exists exam_requests (
        id text primary key,
        student_id text not null references profiles(id) on delete cascade,
        exam_name text not null,
        subject text not null,
        language text not null,
        level text,
        start_at text not null,
        end_at text not null check (end_at > start_at),
        venue_name text not null,
        venue_city text not null,
        notes text,
        eligibility_note text,
        guardian_managed integer not null default 0,
        status text not null default 'open'
          check (status in ('open', 'matched', 'completed', 'cancelled', 'unfilled')),
        cancel_reason text,
        created_at text not null
      );

      create table if not exists claims (
        id text primary key,
        request_id text not null references exam_requests(id) on delete cascade,
        volunteer_id text not null references profiles(id) on delete cascade,
        status text not null default 'pending'
          check (status in ('pending', 'accepted', 'standby', 'declined', 'withdrawn')),
        eligibility_confirmed integer not null default 0,
        withdraw_reason text,
        created_at text not null,
        decided_at text,
        unique (request_id, volunteer_id)
      );

      create table if not exists feedback (
        id text primary key,
        request_id text not null references exam_requests(id) on delete cascade,
        from_user text not null references profiles(id) on delete cascade,
        on_time integer not null,
        followed_instructions integer not null,
        would_work_again integer not null,
        created_at text not null,
        unique (request_id, from_user)
      );

      create table if not exists availability_windows (
        id text primary key,
        volunteer_id text not null references profiles(id) on delete cascade,
        day_of_week text not null check (day_of_week in ('Any', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
        start_time text not null,
        end_time text not null,
        city text,
        notify_matching integer not null default 1,
        created_at text not null
      );

      create table if not exists reminder_preferences (
        user_id text primary key references profiles(id) on delete cascade,
        in_app_enabled integer not null default 1,
        email_opt_in integer not null default 0,
        updated_at text not null
      );

      create table if not exists problem_reports (
        id text primary key,
        request_id text not null references exam_requests(id) on delete cascade,
        reported_by_id text not null references profiles(id) on delete cascade,
        category text not null check (category in ('safety', 'no_show_risk', 'eligibility', 'other')),
        details text not null,
        created_at text not null
      );

      create table if not exists in_app_alerts (
        id text primary key,
        user_id text not null references profiles(id) on delete cascade,
        message text not null,
        created_at text not null,
        read integer not null default 0
      );
    `);
  }

  private runInTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  private seedIfEmpty(): void {
    const row = this.db.prepare('SELECT COUNT(*) as cnt FROM profiles').get() as { cnt: number };
    if (row.cnt > 0) {
      return;
    }
    this.seedDemoData();
  }

  private seedDemoData(): void {
    this.runInTransaction(() => {
      const insertProfile = this.db.prepare(`
        INSERT INTO profiles (
          id, role, display_name, city, languages_json, subjects_json, education_level,
          org_id, verified, is_minor_guardian_account, guardian_name, adult_confirmed,
          completed_exams_count, on_time_rate, last_matched_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const p of DEMO_PROFILES) {
        insertProfile.run(
          p.id,
          p.role,
          p.display_name,
          p.city,
          JSON.stringify(p.languages),
          JSON.stringify(p.subjects),
          p.education_level,
          p.org_id,
          p.verified ? 1 : 0,
          p.is_minor_guardian_account ? 1 : 0,
          p.guardian_name ?? null,
          p.is_adult_confirmed ? 1 : 0,
          p.completed_exams_count,
          p.on_time_rate,
          p.last_matched_at,
          p.created_at
        );
      }

      const insertContact = this.db.prepare(
        'INSERT INTO contact_details (user_id, phone, email) VALUES (?, ?, ?)'
      );
      for (const c of Object.values(DEMO_CONTACTS)) {
        insertContact.run(c.user_id, c.phone, c.email);
      }

      const insertUser = this.db.prepare(
        'INSERT OR IGNORE INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
      );
      const defaultHash = hashAndEncodePassword('ScribeMatch2026!');
      for (const p of DEMO_PROFILES) {
        const contact = DEMO_CONTACTS[p.id];
        const email = (contact?.email ?? `${p.id}@scribematch.org`).toLowerCase();
        insertUser.run(p.id, email, defaultHash, p.role, p.created_at);
      }

      this.db.prepare(`
        INSERT OR IGNORE INTO coordinator_audit_logs (
          id, coordinator_id, target_user_id, action, previous_status, new_status, reason, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        'aud-demo-init',
        'coord-das',
        'vol-arjun',
        'verified',
        'unverified',
        'verified',
        'Initial organization onboarding verification for Vision Foundation (Demo)',
        new Date().toISOString()
      );

      const insertReq = this.db.prepare(`
        INSERT INTO exam_requests (
          id, student_id, exam_name, subject, language, level, start_at, end_at,
          venue_name, venue_city, notes, eligibility_note, guardian_managed,
          status, cancel_reason, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const r of createInitialDemoRequests()) {
        insertReq.run(
          r.id,
          r.student_id,
          r.exam_name,
          r.subject,
          r.language,
          r.level,
          r.start_at,
          r.end_at,
          r.venue_name,
          r.venue_city,
          r.notes,
          r.eligibility_note,
          r.guardian_managed ? 1 : 0,
          r.status,
          r.cancel_reason,
          r.created_at
        );
      }

      const insertClaim = this.db.prepare(`
        INSERT INTO claims (
          id, request_id, volunteer_id, status, eligibility_confirmed,
          withdraw_reason, created_at, decided_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const cl of createInitialDemoClaims()) {
        insertClaim.run(
          cl.id,
          cl.request_id,
          cl.volunteer_id,
          cl.status,
          cl.eligibility_confirmed ? 1 : 0,
          cl.withdraw_reason,
          cl.created_at,
          cl.decided_at
        );
      }

      const insertAlert = this.db.prepare(`
        INSERT INTO in_app_alerts (id, user_id, message, created_at, read)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const a of createInitialAlerts()) {
        insertAlert.run(a.id, a.user_id, a.message, a.created_at, a.read ? 1 : 0);
      }

      const insertAvail = this.db.prepare(`
        INSERT INTO availability_windows (
          id, volunteer_id, day_of_week, start_time, end_time, city, notify_matching, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const w of createInitialAvailabilityWindows()) {
        insertAvail.run(
          w.id,
          w.volunteer_id,
          w.day_of_week,
          w.start_time,
          w.end_time,
          w.city,
          w.notify_matching ? 1 : 0,
          w.created_at
        );
      }
    });
  }

  private ensureUsersSeeded(): void {
    const row = this.db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
    if (row.cnt > 0) {
      return;
    }
    const insertUser = this.db.prepare(
      'INSERT OR IGNORE INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
    );
    const defaultHash = hashAndEncodePassword('ScribeMatch2026!');
    for (const p of DEMO_PROFILES) {
      const contact = DEMO_CONTACTS[p.id];
      const email = (contact?.email ?? `${p.id}@scribematch.org`).toLowerCase();
      insertUser.run(p.id, email, defaultHash, p.role, p.created_at);
    }
  }

  reset(): void {
    this.runInTransaction(() => {
      this.db.exec(`
        DELETE FROM in_app_alerts;
        DELETE FROM problem_reports;
        DELETE FROM reminder_preferences;
        DELETE FROM availability_windows;
        DELETE FROM feedback;
        DELETE FROM coordinator_audit_logs;
        DELETE FROM account_recovery_requests;
        DELETE FROM users;
        DELETE FROM claims;
        DELETE FROM exam_requests;
        DELETE FROM contact_details;
        DELETE FROM profiles;
      `);
    });
    this.seedDemoData();
    this.ensureUsersSeeded();
  }

  close(): void {
    this.db.close();
  }

  private getVolunteerAcceptedRequestsSync(volunteerId: string): ExamRequest[] {
    const rows = this.db
      .prepare(
        `
        SELECT r.* FROM exam_requests r
        JOIN claims c ON c.request_id = r.id
        WHERE c.volunteer_id = ? AND c.status = 'accepted'
      `
      )
      .all(volunteerId) as unknown as RequestRow[];
    return rows.map(mapRequest);
  }

  private resolveCounterpartyContactSync(req: ExamRequest, viewerId: string): ContactDetails | null {
    if (req.status !== 'matched') {
      return null;
    }
    const acceptedRow = this.db
      .prepare(`SELECT * FROM claims WHERE request_id = ? AND status = 'accepted' LIMIT 1`)
      .get(req.id) as ClaimRow | undefined;
    if (!acceptedRow) {
      return null;
    }
    if (viewerId === req.student_id) {
      const contact = this.db
        .prepare('SELECT user_id, phone, email FROM contact_details WHERE user_id = ?')
        .get(acceptedRow.volunteer_id) as ContactDetails | undefined;
      return contact ? { ...contact } : null;
    }
    if (viewerId === acceptedRow.volunteer_id) {
      const contact = this.db
        .prepare('SELECT user_id, phone, email FROM contact_details WHERE user_id = ?')
        .get(req.student_id) as ContactDetails | undefined;
      return contact ? { ...contact } : null;
    }
    return null;
  }

  private insertAlertSync(userId: string, message: string, nowIso: string): void {
    const id = `alert-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${userId}`;
    this.db
      .prepare('INSERT INTO in_app_alerts (id, user_id, message, created_at, read) VALUES (?, ?, ?, ?, 0)')
      .run(id, userId, message, nowIso);
  }

  listDemoProfiles(role?: UserRole): Profile[] {
    const rows = role
      ? (this.db.prepare('SELECT * FROM profiles WHERE role = ?').all(role) as unknown as ProfileRow[])
      : (this.db.prepare('SELECT * FROM profiles').all() as unknown as ProfileRow[]);
    return rows.map(mapProfile);
  }

  getProfileById(profileId: string): Profile | null {
    const row = this.db.prepare('SELECT * FROM profiles WHERE id = ?').get(profileId) as
      | ProfileRow
      | undefined;
    return row ? mapProfile(row) : null;
  }

  updateDemoProfileSafeguards(
    profileId: string,
    patch: Partial<Pick<Profile, 'is_minor_guardian_account' | 'guardian_name' | 'is_adult_confirmed'>>,
    requesterId: string = profileId
  ): Profile {
    if (requesterId !== profileId) {
      throw new HttpError(403, 'Unauthorized: you can only update your own profile safeguards.');
    }
    const existing = this.getProfileById(profileId);
    if (!existing) {
      throw new HttpError(404, 'Profile not found.');
    }

    const nextMinor =
      patch.is_minor_guardian_account !== undefined
        ? patch.is_minor_guardian_account
        : existing.is_minor_guardian_account ?? false;
    const nextGuardian =
      patch.guardian_name !== undefined ? patch.guardian_name : existing.guardian_name ?? null;
    const nextAdult =
      patch.is_adult_confirmed !== undefined ? patch.is_adult_confirmed : existing.is_adult_confirmed;

    this.db
      .prepare(
        `UPDATE profiles
         SET is_minor_guardian_account = ?, guardian_name = ?, adult_confirmed = ?
         WHERE id = ?`
      )
      .run(nextMinor ? 1 : 0, nextGuardian, nextAdult ? 1 : 0, profileId);

    const updated = this.getProfileById(profileId);
    if (!updated) {
      throw new HttpError(404, 'Profile not found.');
    }
    return updated;
  }

  updateProfilePreferences(
    profileId: string,
    input: UpdateProfilePreferencesInput,
    requesterId: string = profileId
  ): Profile {
    if (requesterId !== profileId) {
      throw new HttpError(403, 'Unauthorized: you can only update your own profile preferences.');
    }
    const existing = this.getProfileById(profileId);
    if (!existing) {
      throw new HttpError(404, 'Profile not found.');
    }

    const cleanLanguages = Array.from(
      new Set((input.languages ?? []).map((l) => l.trim()).filter(Boolean))
    );
    if (cleanLanguages.length === 0) {
      throw new HttpError(400, 'Please select or enter at least one exam language.');
    }

    const cleanSubjects = Array.from(
      new Set((input.subjects ?? []).map((s) => s.trim()).filter(Boolean))
    );
    const cleanCity = input.city?.trim() || null;
    const cleanEducation = input.education_level?.trim() || null;

    // Deliberately updates only user-editable preference fields; role, verified, org_id,
    // and completed_exams_count stay strictly immutable from this endpoint.
    this.db
      .prepare(
        `UPDATE profiles
         SET city = ?, languages_json = ?, subjects_json = ?, education_level = ?
         WHERE id = ?`
      )
      .run(
        cleanCity,
        JSON.stringify(cleanLanguages),
        JSON.stringify(cleanSubjects),
        cleanEducation,
        profileId
      );

    const updated = this.getProfileById(profileId);
    if (!updated) {
      throw new HttpError(404, 'Profile not found.');
    }
    return updated;
  }

  listOpenRequests(
    filters: RequestFilters = {},
    viewerVolunteerId?: string
  ): Array<{
    request: ExamRequest;
    student: PublicProfile;
    myClaim: Claim | null;
    eligibility: HardFilterResult | null;
    matchRank: CandidateRankResult | null;
    matchesAvailability: boolean;
  }> {
    const nowIso = new Date().toISOString();
    const allOpen = (
      this.db
        .prepare("SELECT * FROM exam_requests WHERE status = 'open' ORDER BY start_at ASC")
        .all() as unknown as RequestRow[]
    ).map(mapRequest);

    const openRequests = filterOpenRequests(allOpen, filters, nowIso);
    const viewer = viewerVolunteerId ? this.getProfileById(viewerVolunteerId) : null;
    const viewerAccepted = viewer ? this.getVolunteerAcceptedRequestsSync(viewer.id) : [];
    const viewerPublic = viewer ? toPublicProfile(viewer) : null;
    const viewerWindows = viewer
      ? (
          this.db
            .prepare('SELECT * FROM availability_windows WHERE volunteer_id = ?')
            .all(viewer.id) as unknown as AvailabilityRow[]
        ).map(mapAvailability)
      : [];

    let results = openRequests.map((req) => {
      const stu = this.getProfileById(req.student_id);
      const myClaimRow = viewer
        ? (this.db
            .prepare('SELECT * FROM claims WHERE request_id = ? AND volunteer_id = ?')
            .get(req.id, viewer.id) as ClaimRow | undefined)
        : undefined;
      const myClaim = myClaimRow ? mapClaim(myClaimRow) : null;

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

      const fallbackStudent: PublicProfile = {
        id: req.student_id,
        role: 'student',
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
      };

      return {
        request: req,
        student: stu ? toPublicProfile(stu) : fallbackStudent,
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

  listStudentRequests(
    studentId: string,
    requesterId: string = studentId
  ): Array<{ request: ExamRequest; claims: ClaimWithVolunteer[] }> {
    if (requesterId !== studentId) {
      throw new HttpError(403, 'Unauthorized: you can only view your own exam requests.');
    }
    const reqs = (
      this.db
        .prepare('SELECT * FROM exam_requests WHERE student_id = ? ORDER BY start_at ASC')
        .all(studentId) as unknown as RequestRow[]
    ).map(mapRequest);

    const nowIso = new Date().toISOString();
    return reqs.map((req) => {
      const claimRows = (
        this.db
          .prepare('SELECT * FROM claims WHERE request_id = ?')
          .all(req.id) as unknown as ClaimRow[]
      ).map(mapClaim);

      const claimsWithVolunteers = claimRows.map((claim) => {
        const vol = this.getProfileById(claim.volunteer_id);
        if (!vol) {
          throw new HttpError(500, `Missing volunteer profile for claim ${claim.id}`);
        }
        const pub = toPublicProfile(vol);
        return {
          ...claim,
          volunteer: pub,
          ranking: calculateMatchScore(req, pub, nowIso),
        };
      });
      const ranked: ClaimWithVolunteer[] = rankCandidates(claimsWithVolunteers);
      return {
        request: req,
        claims: ranked,
      };
    });
  }

  getRequestDetail(requestId: string, viewerId: string): RequestDetail {
    const reqRow = this.db.prepare('SELECT * FROM exam_requests WHERE id = ?').get(requestId) as
      | RequestRow
      | undefined;
    if (!reqRow) {
      throw new HttpError(404, 'Exam request not found.');
    }
    const req = mapRequest(reqRow);
    const stu = this.getProfileById(req.student_id);
    if (!stu) {
      throw new HttpError(500, 'Student profile missing.');
    }
    const viewer = this.getProfileById(viewerId);
    if (!viewer) {
      throw new HttpError(401, 'Viewer profile not found.');
    }

    const claimRows = (
      this.db
        .prepare('SELECT * FROM claims WHERE request_id = ?')
        .all(req.id) as unknown as ClaimRow[]
    ).map(mapClaim);

    const viewerHasClaim = claimRows.some((c) => c.volunteer_id === viewerId);
    const canView =
      req.student_id === viewerId ||
      viewer.role === 'coordinator' ||
      (viewer.role === 'volunteer' && (req.status === 'open' || viewerHasClaim));

    if (!canView) {
      throw new HttpError(403, 'Unauthorized: you cannot view details for this request.');
    }

    const nowIso = new Date().toISOString();
    let visibleClaims: ClaimWithVolunteer[] = [];
    if (req.student_id === viewerId) {
      const rawClaims = claimRows.map((c) => {
        const vol = this.getProfileById(c.volunteer_id)!;
        const pub = toPublicProfile(vol);
        return {
          ...c,
          volunteer: pub,
          ranking: calculateMatchScore(req, pub, nowIso),
        };
      });
      visibleClaims = rankCandidates(rawClaims);
    } else if (viewer.role === 'volunteer') {
      const mine = claimRows.filter((c) => c.volunteer_id === viewerId);
      visibleClaims = mine.map((c) => {
        const pub = toPublicProfile(viewer);
        return {
          ...c,
          volunteer: pub,
          ranking: calculateMatchScore(req, pub, nowIso),
        };
      });
    }

    const myClaim =
      viewer.role === 'volunteer'
        ? claimRows.find((c) => c.volunteer_id === viewerId) ?? null
        : null;

    const contact = this.resolveCounterpartyContactSync(req, viewerId);
    const acceptedClaim = claimRows.find((c) => c.status === 'accepted');
    const isMatchParticipant =
      viewerId === req.student_id || (acceptedClaim && viewerId === acceptedClaim.volunteer_id);

    const existingFb = isMatchParticipant
      ? (this.db
          .prepare('SELECT * FROM feedback WHERE request_id = ? AND from_user = ?')
          .get(req.id, viewerId) as FeedbackRow | undefined)
      : undefined;

    const myFeedback: Feedback | null = existingFb
      ? {
          id: existingFb.id,
          request_id: existingFb.request_id,
          from_user: existingFb.from_user,
          on_time: Boolean(existingFb.on_time),
          followed_instructions: Boolean(existingFb.followed_instructions),
          would_work_again: Boolean(existingFb.would_work_again),
          created_at: existingFb.created_at,
        }
      : null;

    const feedbackCountRow = this.db
      .prepare('SELECT COUNT(*) as cnt FROM feedback WHERE request_id = ?')
      .get(req.id) as { cnt: number };

    const conflictCheck =
      viewer.role === 'volunteer'
        ? evaluateHardFilters(
            req,
            viewer,
            this.getVolunteerAcceptedRequestsSync(viewer.id),
            new Date().toISOString()
          )
        : null;

    return {
      request: req,
      student: toPublicProfile(stu),
      claims: visibleClaims,
      myClaim,
      counterpartyContact: contact,
      conflictCheck,
      myFeedback,
      feedbackReceivedCount: feedbackCountRow.cnt,
    };
  }

  createRequest(studentId: string, input: CreateRequestInput): ExamRequest {
    const stu = this.getProfileById(studentId);
    if (!stu || stu.role !== 'student') {
      throw new HttpError(403, 'Only student or guardian accounts can create exam requests.');
    }

    const startDate = new Date(`${input.date}T${input.start_time}:00`);
    const endDate = new Date(`${input.date}T${input.end_time}:00`);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      throw new HttpError(400, 'Enter a valid exam date and start/end times.');
    }
    if (endDate <= startDate) {
      throw new HttpError(400, 'Exam end time must be after start time.');
    }

    const nowIso = new Date().toISOString();
    const newReq: ExamRequest = {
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

    return this.runInTransaction(() => {
      this.db
        .prepare(
          `
          INSERT INTO exam_requests (
            id, student_id, exam_name, subject, language, level, start_at, end_at,
            venue_name, venue_city, notes, eligibility_note, guardian_managed,
            status, cancel_reason, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          newReq.id,
          newReq.student_id,
          newReq.exam_name,
          newReq.subject,
          newReq.language,
          newReq.level,
          newReq.start_at,
          newReq.end_at,
          newReq.venue_name,
          newReq.venue_city,
          newReq.notes,
          newReq.eligibility_note,
          newReq.guardian_managed ? 1 : 0,
          newReq.status,
          newReq.cancel_reason,
          newReq.created_at
        );

      const { dateLabel, timeRangeLabel } = formatExamDateTime(newReq.start_at, newReq.end_at);
      const notifyVolunteers = this.db
        .prepare("SELECT * FROM profiles WHERE role = 'volunteer'")
        .all() as unknown as ProfileRow[];

      for (const volRow of notifyVolunteers) {
        const vol = mapProfile(volRow);
        if (!vol.languages.some((l) => l.toLowerCase() === newReq.language.toLowerCase())) {
          continue;
        }
        if (checkVolunteerClaimConflict(newReq, this.getVolunteerAcceptedRequestsSync(vol.id))) {
          continue;
        }
        const windows = (
          this.db
            .prepare(
              'SELECT * FROM availability_windows WHERE volunteer_id = ? AND notify_matching = 1'
            )
            .all(vol.id) as unknown as AvailabilityRow[]
        ).map(mapAvailability);

        if (windows.length > 0 && doesRequestMatchAvailability(newReq, toPublicProfile(vol), windows)) {
          this.insertAlertSync(
            vol.id,
            `Matching request in your availability window: "${newReq.exam_name}" (${newReq.subject}, ${dateLabel} · ${timeRangeLabel}, ${newReq.venue_city}).`,
            nowIso
          );
        }
      }

      return newReq;
    });
  }

  cancelRequest(requestId: string, studentId: string, reason: string): ExamRequest {
    const validationError = validateWithdrawReason(reason);
    if (validationError) {
      throw new HttpError(400, validationError);
    }

    return this.runInTransaction(() => {
      const reqRow = this.db.prepare('SELECT * FROM exam_requests WHERE id = ?').get(requestId) as
        | RequestRow
        | undefined;
      if (!reqRow) {
        throw new HttpError(404, 'Exam request not found.');
      }
      if (reqRow.student_id !== studentId) {
        throw new HttpError(403, 'Only the requesting student or guardian can cancel this request.');
      }
      if (reqRow.status === 'cancelled' || reqRow.status === 'completed') {
        throw new HttpError(409, `Cannot cancel a request that is already ${reqRow.status}.`);
      }

      const trimmedReason = reason.trim();
      const nowIso = new Date().toISOString();
      this.db
        .prepare("UPDATE exam_requests SET status = 'cancelled', cancel_reason = ? WHERE id = ?")
        .run(trimmedReason, requestId);

      const claimRows = (
        this.db.prepare('SELECT * FROM claims WHERE request_id = ?').all(requestId) as unknown as ClaimRow[]
      ).map(mapClaim);

      for (const c of claimRows) {
        if (c.status === 'accepted' || c.status === 'standby' || c.status === 'pending') {
          this.db
            .prepare("UPDATE claims SET status = 'declined', decided_at = ? WHERE id = ?")
            .run(nowIso, c.id);
          this.insertAlertSync(
            c.volunteer_id,
            `Exam request "${reqRow.exam_name}" was cancelled by the student/guardian (${trimmedReason}).`,
            nowIso
          );
        }
      }

      const updated = this.db
        .prepare('SELECT * FROM exam_requests WHERE id = ?')
        .get(requestId) as unknown as RequestRow;
      return mapRequest(updated);
    });
  }

  claimRequest(requestId: string, volunteerId: string, eligibilityConfirmed: boolean): Claim {
    return this.runInTransaction(() => {
      const vol = this.getProfileById(volunteerId);
      if (!vol || vol.role !== 'volunteer') {
        throw new HttpError(403, 'Only volunteer accounts can claim exam requests.');
      }
      if (!vol.is_adult_confirmed) {
        throw new HttpError(403, 'Volunteer 18+ safeguard confirmation is required.');
      }
      if (!eligibilityConfirmed) {
        throw new HttpError(
          400,
          'Please confirm you meet the exam eligibility rules before submitting a claim.'
        );
      }

      const reqRow = this.db.prepare('SELECT * FROM exam_requests WHERE id = ?').get(requestId) as
        | RequestRow
        | undefined;
      if (!reqRow) {
        throw new HttpError(404, 'Exam request not found.');
      }
      const req = mapRequest(reqRow);
      const duplicate = this.db
        .prepare('SELECT id FROM claims WHERE request_id = ? AND volunteer_id = ?')
        .get(req.id, volunteerId);
      if (duplicate) {
        throw new HttpError(409, 'You have already submitted a claim for this exam request.');
      }

      const nowIso = new Date().toISOString();
      const acceptedRequests = this.getVolunteerAcceptedRequestsSync(volunteerId);
      const filterResult = evaluateHardFilters(req, vol, acceptedRequests, nowIso);
      if (!filterResult.eligible) {
        throw new HttpError(409, filterResult.reasons[0] ?? 'Not eligible to claim this request.');
      }

      const claim: Claim = {
        id: `claim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        request_id: req.id,
        volunteer_id: volunteerId,
        status: 'pending',
        eligibility_confirmed: true,
        withdraw_reason: null,
        created_at: nowIso,
        decided_at: null,
      };

      this.db
        .prepare(
          `
          INSERT INTO claims (
            id, request_id, volunteer_id, status, eligibility_confirmed,
            withdraw_reason, created_at, decided_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          claim.id,
          claim.request_id,
          claim.volunteer_id,
          claim.status,
          1,
          null,
          claim.created_at,
          null
        );

      return claim;
    });
  }

  acceptClaim(
    claimId: string,
    studentId: string
  ): { request: ExamRequest; contact: ContactDetails | null } {
    return this.runInTransaction(() => {
      const targetRow = this.db.prepare('SELECT * FROM claims WHERE id = ?').get(claimId) as
        | ClaimRow
        | undefined;
      if (!targetRow) {
        throw new HttpError(404, 'Claim not found.');
      }
      const targetClaim = mapClaim(targetRow);
      const reqRow = this.db
        .prepare('SELECT * FROM exam_requests WHERE id = ?')
        .get(targetClaim.request_id) as RequestRow | undefined;
      if (!reqRow) {
        throw new HttpError(404, 'Exam request not found.');
      }
      const req = mapRequest(reqRow);
      if (req.student_id !== studentId) {
        throw new HttpError(403, 'Only the requesting student or guardian can accept this claim.');
      }
      if (req.status !== 'open') {
        throw new HttpError(409, 'This exam request is no longer open for new matches.');
      }

      const volAccepted = this.getVolunteerAcceptedRequestsSync(targetClaim.volunteer_id);
      const conflict = checkVolunteerClaimConflict(req, volAccepted);
      if (conflict) {
        throw new HttpError(
          409,
          `Cannot accept this claim because the volunteer now has an overlapping accepted exam ("${conflict.exam_name}").`
        );
      }

      const nowIso = new Date().toISOString();
      const reqClaims = (
        this.db.prepare('SELECT * FROM claims WHERE request_id = ?').all(req.id) as unknown as ClaimRow[]
      ).map(mapClaim);

      const { updatedRequest, updatedClaims } = applyAcceptClaimTransition(
        req,
        reqClaims,
        claimId,
        nowIso
      );

      this.db
        .prepare('UPDATE exam_requests SET status = ? WHERE id = ?')
        .run(updatedRequest.status, updatedRequest.id);

      const updateClaimStmt = this.db.prepare(
        'UPDATE claims SET status = ?, decided_at = ? WHERE id = ?'
      );
      for (const c of updatedClaims) {
        updateClaimStmt.run(c.status, c.decided_at, c.id);
      }

      this.db
        .prepare('UPDATE profiles SET last_matched_at = ? WHERE id = ?')
        .run(nowIso, targetClaim.volunteer_id);

      this.insertAlertSync(
        targetClaim.volunteer_id,
        `Your claim for "${req.exam_name}" was accepted! Contact details are now visible on your match schedule.`,
        nowIso
      );

      const standbyClaim = updatedClaims.find((c) => c.status === 'standby');
      if (standbyClaim) {
        this.insertAlertSync(
          standbyClaim.volunteer_id,
          `You are marked as Standby backup for "${req.exam_name}". We will alert you if the primary scribe withdraws.`,
          nowIso
        );
      }

      const contact = this.resolveCounterpartyContactSync(updatedRequest, studentId);
      return {
        request: updatedRequest,
        contact,
      };
    });
  }

  declineClaim(claimId: string, studentId: string): Claim {
    return this.runInTransaction(() => {
      const claimRow = this.db.prepare('SELECT * FROM claims WHERE id = ?').get(claimId) as
        | ClaimRow
        | undefined;
      if (!claimRow) {
        throw new HttpError(404, 'Claim not found.');
      }
      const claim = mapClaim(claimRow);
      const reqRow = this.db
        .prepare('SELECT * FROM exam_requests WHERE id = ?')
        .get(claim.request_id) as RequestRow | undefined;
      if (!reqRow || reqRow.student_id !== studentId) {
        throw new HttpError(403, 'Only the requesting student or guardian can decline this claim.');
      }
      if (claim.status !== 'pending' && claim.status !== 'standby') {
        throw new HttpError(409, `Cannot decline a claim with status "${claim.status}".`);
      }
      const nowIso = new Date().toISOString();
      this.db
        .prepare("UPDATE claims SET status = 'declined', decided_at = ? WHERE id = ?")
        .run(nowIso, claimId);
      const updated = this.db
        .prepare('SELECT * FROM claims WHERE id = ?')
        .get(claimId) as unknown as ClaimRow;
      return mapClaim(updated);
    });
  }

  withdrawClaim(claimId: string, volunteerId: string, reason: string): ExamRequest {
    const validationErr = validateWithdrawReason(reason);
    if (validationErr) {
      throw new HttpError(400, validationErr);
    }

    return this.runInTransaction(() => {
      const targetRow = this.db.prepare('SELECT * FROM claims WHERE id = ?').get(claimId) as
        | ClaimRow
        | undefined;
      if (!targetRow) {
        throw new HttpError(404, 'Claim not found.');
      }
      const target = mapClaim(targetRow);
      if (target.volunteer_id !== volunteerId) {
        throw new HttpError(403, 'You can only withdraw your own claim.');
      }
      const reqRow = this.db
        .prepare('SELECT * FROM exam_requests WHERE id = ?')
        .get(target.request_id) as RequestRow | undefined;
      if (!reqRow) {
        throw new HttpError(404, 'Exam request not found.');
      }

      const nowIso = new Date().toISOString();
      const req = mapRequest(reqRow);
      const reqClaims = (
        this.db.prepare('SELECT * FROM claims WHERE request_id = ?').all(req.id) as unknown as ClaimRow[]
      ).map(mapClaim);

      const {
        updatedRequest,
        updatedClaims,
        promotedStandbyClaim,
        standbyVolunteerIdsToAlert,
      } = applyWithdrawClaimTransition(req, reqClaims, claimId, reason, nowIso, (standbyVolId) => {
        const standbyAccepted = this.getVolunteerAcceptedRequestsSync(standbyVolId);
        return checkVolunteerClaimConflict(req, standbyAccepted) === null;
      });

      this.db
        .prepare('UPDATE exam_requests SET status = ? WHERE id = ?')
        .run(updatedRequest.status, updatedRequest.id);

      const updateClaimStmt = this.db.prepare(
        'UPDATE claims SET status = ?, withdraw_reason = ?, decided_at = ? WHERE id = ?'
      );
      for (const c of updatedClaims) {
        updateClaimStmt.run(c.status, c.withdraw_reason, c.decided_at, c.id);
      }

      if (target.status === 'accepted') {
        if (promotedStandbyClaim) {
          const promotedVol = this.getProfileById(promotedStandbyClaim.volunteer_id);
          this.db
            .prepare('UPDATE profiles SET last_matched_at = ? WHERE id = ?')
            .run(nowIso, promotedStandbyClaim.volunteer_id);

          this.insertAlertSync(
            req.student_id,
            `Your primary scribe withdrew from "${req.exam_name}" (${reason.trim()}). Standby scribe ${
              promotedVol?.display_name ?? 'backup volunteer'
            } was automatically promoted to accepted!`,
            nowIso
          );
          this.insertAlertSync(
            promotedStandbyClaim.volunteer_id,
            `Promoted from standby: You are now the confirmed scribe for "${req.exam_name}". Contact details are visible in My Schedule.`,
            nowIso
          );
        } else {
          this.insertAlertSync(
            req.student_id,
            `Your matched scribe withdrew from "${req.exam_name}" (${reason.trim()}). The request has been re-opened${
              standbyVolunteerIdsToAlert.length > 0
                ? ' (standby scribe had a schedule conflict)'
                : ''
            }.`,
            nowIso
          );
          for (const standbyId of standbyVolunteerIdsToAlert) {
            this.insertAlertSync(
              standbyId,
              `Backup notice: The primary scribe withdrew from "${req.exam_name}", but it overlaps another slot you hold.`,
              nowIso
            );
          }
        }
      }

      return updatedRequest;
    });
  }

  getMySchedule(
    userId: string,
    role: 'student' | 'volunteer',
    requesterId: string = userId
  ): ScheduleItem[] {
    if (requesterId !== userId) {
      throw new HttpError(403, 'Unauthorized: you can only read your own schedule.');
    }
    const nowIso = new Date().toISOString();

    if (role === 'student') {
      const myReqs = (
        this.db
          .prepare(
            "SELECT * FROM exam_requests WHERE student_id = ? AND status != 'cancelled' ORDER BY start_at ASC"
          )
          .all(userId) as unknown as RequestRow[]
      ).map(mapRequest);

      return myReqs.map((req) => {
        const acceptedRow = this.db
          .prepare("SELECT * FROM claims WHERE request_id = ? AND status = 'accepted' LIMIT 1")
          .get(req.id) as ClaimRow | undefined;
        const acceptedClaim = acceptedRow ? mapClaim(acceptedRow) : null;
        const vol = acceptedClaim ? this.getProfileById(acceptedClaim.volunteer_id) : null;
        return {
          request: req,
          claim: acceptedClaim,
          counterpartyName: vol ? vol.display_name : 'Awaiting matched scribe',
          counterpartyContact: this.resolveCounterpartyContactSync(req, userId),
          isUpcomingSoon: isWithinDays(req.start_at, 7, nowIso),
        };
      });
    }

    const rows = this.db
      .prepare(
        `
        SELECT c.* FROM claims c
        JOIN exam_requests r ON r.id = c.request_id
        WHERE c.volunteer_id = ? AND c.status != 'withdrawn'
        ORDER BY r.start_at ASC
      `
      )
      .all(userId) as unknown as ClaimRow[];

    const items: ScheduleItem[] = [];
    for (const row of rows) {
      const claim = mapClaim(row);
      const reqRow = this.db
        .prepare('SELECT * FROM exam_requests WHERE id = ?')
        .get(claim.request_id) as RequestRow | undefined;
      if (!reqRow) continue;
      const req = mapRequest(reqRow);
      const student = this.getProfileById(req.student_id);
      items.push({
        request: req,
        claim,
        counterpartyName: student ? student.display_name : 'Demo Student',
        counterpartyContact: this.resolveCounterpartyContactSync(req, userId),
        isUpcomingSoon: isWithinDays(req.start_at, 7, nowIso),
      });
    }
    return items;
  }

  listMyAlerts(userId: string, requesterId: string = userId): InAppAlert[] {
    if (requesterId !== userId) {
      throw new HttpError(403, 'Unauthorized: you can only read your own alerts.');
    }
    const rows = this.db
      .prepare('SELECT * FROM in_app_alerts WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as unknown as AlertRow[];
    return rows.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      message: r.message,
      created_at: r.created_at,
      read: Boolean(r.read),
    }));
  }

  dismissAlert(alertId: string, requesterId?: string): void {
    if (requesterId) {
      const existing = this.db
        .prepare('SELECT user_id FROM in_app_alerts WHERE id = ?')
        .get(alertId) as { user_id: string } | undefined;
      if (existing && existing.user_id !== requesterId) {
        throw new HttpError(403, 'Unauthorized: you can only dismiss your own alerts.');
      }
    }
    this.db.prepare('DELETE FROM in_app_alerts WHERE id = ?').run(alertId);
  }

  dismissAllAlerts(userId: string, requesterId: string = userId): { dismissedCount: number } {
    if (requesterId !== userId) {
      throw new HttpError(403, 'Unauthorized: you can only dismiss your own alerts.');
    }
    const info = this.db.prepare('DELETE FROM in_app_alerts WHERE user_id = ?').run(userId);
    return { dismissedCount: Number(info.changes) };
  }

  reportProblem(input: {
    request_id: string;
    reported_by_id: string;
    category: ProblemReport['category'];
    details: string;
  }): ProblemReport {
    const trimmed = input.details.trim();
    if (!trimmed || trimmed.length < 10) {
      throw new HttpError(
        400,
        'Please describe the issue in at least 10 characters so it can be reviewed.'
      );
    }
    const reqExists = this.db
      .prepare('SELECT id FROM exam_requests WHERE id = ?')
      .get(input.request_id);
    if (!reqExists) {
      throw new HttpError(404, 'Exam request not found.');
    }

    const report: ProblemReport = {
      id: `report-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      request_id: input.request_id,
      reported_by_id: input.reported_by_id,
      category: input.category,
      details: trimmed,
      created_at: new Date().toISOString(),
    };

    this.db
      .prepare(
        'INSERT INTO problem_reports (id, request_id, reported_by_id, category, details, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        report.id,
        report.request_id,
        report.reported_by_id,
        report.category,
        report.details,
        report.created_at
      );

    return report;
  }

  markRequestCompleted(requestId: string, userId: string): ExamRequest {
    return this.runInTransaction(() => {
      const reqRow = this.db.prepare('SELECT * FROM exam_requests WHERE id = ?').get(requestId) as
        | RequestRow
        | undefined;
      if (!reqRow) {
        throw new HttpError(404, 'Exam request not found.');
      }
      const req = mapRequest(reqRow);
      const acceptedRow = this.db
        .prepare("SELECT * FROM claims WHERE request_id = ? AND status = 'accepted' LIMIT 1")
        .get(req.id) as ClaimRow | undefined;

      const isAuthorized =
        userId === req.student_id || (acceptedRow && userId === acceptedRow.volunteer_id);
      if (!isAuthorized) {
        throw new HttpError(
          403,
          'Only the matched student or accepted scribe can mark this exam completed.'
        );
      }
      if (req.status !== 'matched') {
        throw new HttpError(
          409,
          `Only matched requests can be marked completed (current status: ${req.status}).`
        );
      }

      this.db.prepare("UPDATE exam_requests SET status = 'completed' WHERE id = ?").run(req.id);
      if (acceptedRow) {
        this.db
          .prepare('UPDATE profiles SET completed_exams_count = completed_exams_count + 1 WHERE id = ?')
          .run(acceptedRow.volunteer_id);
      }
      const updated = this.db
        .prepare('SELECT * FROM exam_requests WHERE id = ?')
        .get(req.id) as unknown as RequestRow;
      return mapRequest(updated);
    });
  }

  submitFeedback(requestId: string, fromUserId: string, input: SubmitFeedbackInput): Feedback {
    return this.runInTransaction(() => {
      const reqRow = this.db.prepare('SELECT * FROM exam_requests WHERE id = ?').get(requestId) as
        | RequestRow
        | undefined;
      if (!reqRow) {
        throw new HttpError(404, 'Exam request not found.');
      }
      const req = mapRequest(reqRow);
      if (req.status !== 'completed') {
        throw new HttpError(409, 'Feedback can only be submitted after the exam is marked completed.');
      }

      const acceptedRow = this.db
        .prepare("SELECT * FROM claims WHERE request_id = ? AND status = 'accepted' LIMIT 1")
        .get(req.id) as ClaimRow | undefined;

      const isAuthorized =
        fromUserId === req.student_id || (acceptedRow && fromUserId === acceptedRow.volunteer_id);
      if (!isAuthorized) {
        throw new HttpError(
          403,
          'Only the matched student or volunteer can submit feedback for this exam.'
        );
      }

      const existing = this.db
        .prepare('SELECT id FROM feedback WHERE request_id = ? AND from_user = ?')
        .get(requestId, fromUserId);
      if (existing) {
        throw new HttpError(409, 'You have already submitted feedback for this exam.');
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

      this.db
        .prepare(
          `
          INSERT INTO feedback (
            id, request_id, from_user, on_time, followed_instructions, would_work_again, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `
        )
        .run(
          fb.id,
          fb.request_id,
          fb.from_user,
          fb.on_time ? 1 : 0,
          fb.followed_instructions ? 1 : 0,
          fb.would_work_again ? 1 : 0,
          fb.created_at
        );

      if (fromUserId === req.student_id && acceptedRow) {
        const vol = this.getProfileById(acceptedRow.volunteer_id);
        if (vol) {
          const nextRate = input.on_time
            ? Math.min(1, Number(((vol.on_time_rate * 4 + 1) / 5).toFixed(2)))
            : Math.max(0, Number(((vol.on_time_rate * 4) / 5).toFixed(2)));
          this.db.prepare('UPDATE profiles SET on_time_rate = ? WHERE id = ?').run(nextRate, vol.id);
        }
      }

      return fb;
    });
  }

  getCoordinatorOverview(coordinatorId: string): CoordinatorOverview {
    const coord = this.getProfileById(coordinatorId);
    if (!coord || coord.role !== 'coordinator') {
      throw new HttpError(403, 'Coordinator profile not found or unauthorized.');
    }

    const orgName = coord.org_id
      ? DEMO_ORG_NAMES[coord.org_id] ?? 'Partner Organization (Demo)'
      : 'Partner Organization (Demo)';

    const volunteers = (
      this.db
        .prepare(
          "SELECT * FROM profiles WHERE role = 'volunteer' ORDER BY verified ASC, display_name ASC"
        )
        .all() as unknown as ProfileRow[]
    ).map(mapProfile);

    const nowMs = Date.now();
    const unfilledReqs = (
      this.db
        .prepare(
          "SELECT * FROM exam_requests WHERE status IN ('open', 'unfilled') ORDER BY start_at ASC"
        )
        .all() as unknown as RequestRow[]
    ).map(mapRequest);

    const unfilledRequests = unfilledReqs.map((req) => {
      const stu = this.getProfileById(req.student_id);
      const countRow = this.db
        .prepare("SELECT COUNT(*) as cnt FROM claims WHERE request_id = ? AND status = 'pending'")
        .get(req.id) as { cnt: number };
      const hoursUntilExam = Math.round((Date.parse(req.start_at) - nowMs) / (1000 * 60 * 60));
      return {
        request: req,
        studentName: stu?.display_name ?? 'Demo Student',
        pendingClaimsCount: countRow.cnt,
        hoursUntilExam,
      };
    });

    const reportRows = this.db
      .prepare('SELECT * FROM problem_reports ORDER BY created_at DESC')
      .all() as unknown as ReportRow[];

    const recentReports = reportRows.map((r) => {
      const reqRow = this.db
        .prepare('SELECT exam_name FROM exam_requests WHERE id = ?')
        .get(r.request_id) as { exam_name: string } | undefined;
      const reporter = this.getProfileById(r.reported_by_id);
      return {
        id: r.id,
        request_id: r.request_id,
        reported_by_id: r.reported_by_id,
        category: r.category as ProblemReport['category'],
        details: r.details,
        created_at: r.created_at,
        examName: reqRow?.exam_name ?? 'Unknown request',
        reporterName: reporter?.display_name ?? 'Demo user',
      };
    });

    return {
      coordinator: coord,
      orgName,
      volunteers,
      unfilledRequests,
      recentReports,
    };
  }

  setVolunteerVerification(volunteerId: string, coordinatorId: string, verified: boolean): Profile {
    return this.runInTransaction(() => {
      const coord = this.getProfileById(coordinatorId);
      if (!coord || coord.role !== 'coordinator') {
        throw new HttpError(403, 'Only coordinators can verify volunteer scribes.');
      }
      const vol = this.getProfileById(volunteerId);
      if (!vol || vol.role !== 'volunteer') {
        throw new HttpError(404, 'Volunteer profile not found.');
      }

      const nextOrgId = verified ? coord.org_id ?? 'org-vision-demo' : null;
      this.db
        .prepare('UPDATE profiles SET verified = ?, org_id = ? WHERE id = ?')
        .run(verified ? 1 : 0, nextOrgId, volunteerId);

      const orgName = coord.org_id
        ? DEMO_ORG_NAMES[coord.org_id] ?? 'Partner Organization (Demo)'
        : 'Partner Organization (Demo)';

      const nowIso = new Date().toISOString();
      this.db
        .prepare(`
          INSERT INTO coordinator_audit_logs (
            id, coordinator_id, target_user_id, action, previous_status, new_status, reason, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          coordinatorId,
          volunteerId,
          verified ? 'verified' : 'revoked',
          vol.verified ? 'verified' : 'unverified',
          verified ? 'verified' : 'unverified',
          verified
            ? `Verified by coordinator from ${orgName}`
            : `Verification revoked by coordinator from ${orgName}`,
          nowIso
        );

      this.insertAlertSync(
        volunteerId,
        verified
          ? `Your volunteer profile was verified by ${orgName}.`
          : `Your organization verification from ${orgName} was removed.`,
        nowIso
      );

      const updated = this.getProfileById(volunteerId);
      if (!updated) {
        throw new HttpError(404, 'Volunteer profile not found.');
      }
      return updated;
    });
  }

  listCoordinatorAuditLogs(coordinatorId: string): CoordinatorAuditLog[] {
    const coord = this.getProfileById(coordinatorId);
    if (!coord || coord.role !== 'coordinator') {
      throw new HttpError(403, 'Unauthorized: only coordinators can view audit logs.');
    }
    const rows = this.db
      .prepare(`
        SELECT 
          a.id,
          a.coordinator_id,
          a.target_user_id as volunteer_id,
          a.action,
          a.created_at,
          p_vol.display_name as volunteer_name,
          p_coord.display_name as coordinator_name,
          p_coord.org_id as org_id
        FROM coordinator_audit_logs a
        LEFT JOIN profiles p_vol ON a.target_user_id = p_vol.id
        LEFT JOIN profiles p_coord ON a.coordinator_id = p_coord.id
        ORDER BY a.created_at DESC
      `)
      .all() as unknown as Array<{
        id: string;
        coordinator_id: string;
        volunteer_id: string;
        action: string;
        created_at: string;
        volunteer_name: string | null;
        coordinator_name: string | null;
        org_id: string | null;
      }>;

    return rows.map((r) => ({
      id: r.id,
      coordinator_id: r.coordinator_id,
      volunteer_id: r.volunteer_id,
      volunteer_name: r.volunteer_name ?? 'Volunteer',
      coordinator_name: r.coordinator_name ?? 'Coordinator',
      action: r.action as 'verified' | 'revoked',
      org_id: r.org_id ?? null,
      created_at: r.created_at,
    }));
  }

  registerUser(
    input: RegisterUserInput,
    sessionSecret: string
  ): { profile: Profile; token: string } {
    return this.runInTransaction(() => {
      const email = input.email?.trim().toLowerCase();
      if (!email || !email.includes('@') || !email.includes('.')) {
        throw new HttpError(400, 'A valid email address is required.');
      }
      const password = input.password?.trim();
      if (!password || password.length < 8) {
        throw new HttpError(400, 'Password must be at least 8 characters long.');
      }
      const displayName = input.displayName?.trim();
      if (!displayName || displayName.length < 2) {
        throw new HttpError(400, 'Display name must be at least 2 characters.');
      }
      const role = input.role;
      if (role !== 'student' && role !== 'volunteer') {
        throw new HttpError(400, 'Role must be student or volunteer.');
      }
      const phone = input.phone?.trim();
      if (!phone || phone.length < 7) {
        throw new HttpError(400, 'A valid contact phone number is required.');
      }
      const city = input.city?.trim();
      if (!city) {
        throw new HttpError(400, 'City / Metro area is required.');
      }

      if (role === 'volunteer' && !input.adultConfirmed) {
        throw new HttpError(400, 'Volunteers must confirm they are at least 18 years old.');
      }

      if (role === 'student' && input.isMinorGuardian && !input.guardianName?.trim()) {
        throw new HttpError(400, 'Guardian full name is required for student accounts under 18.');
      }

      const existing = this.db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(email) as { id: string } | undefined;
      if (existing) {
        throw new HttpError(
          409,
          'An account with this email address already exists. Please sign in.'
        );
      }

      const id = `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();
      const passwordHash = hashAndEncodePassword(password);

      this.db
        .prepare(`
          INSERT INTO profiles (
            id, role, display_name, city, languages_json, subjects_json, education_level,
            org_id, verified, is_minor_guardian_account, guardian_name, adult_confirmed,
            completed_exams_count, on_time_rate, last_matched_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          id,
          role,
          displayName,
          city,
          JSON.stringify(input.languages?.length ? input.languages : ['English']),
          JSON.stringify(input.subjects ?? []),
          input.educationLevel ?? null,
          null,
          0,
          input.isMinorGuardian ? 1 : 0,
          input.guardianName?.trim() ?? null,
          input.adultConfirmed ? 1 : 0,
          0,
          1.0,
          null,
          nowIso
        );

      this.db
        .prepare('INSERT INTO contact_details (user_id, phone, email) VALUES (?, ?, ?)')
        .run(id, phone, email);

      this.db
        .prepare('INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(id, email, passwordHash, role, nowIso);

      const profile = this.getProfileById(id);
      if (!profile) {
        throw new HttpError(500, 'Failed to create profile.');
      }
      const token = signSessionToken(profile.id, profile.role, sessionSecret);
      return { profile, token };
    });
  }

  loginUser(
    input: LoginUserInput,
    sessionSecret: string
  ): { profile: Profile; token: string } {
    const email = input.email?.trim().toLowerCase();
    const password = input.password?.trim();
    if (!email || !password) {
      throw new HttpError(400, 'Email and password are required.');
    }

    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          role: string;
        }
      | undefined;

    if (!row) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const valid = verifyEncodedPassword(password, row.password_hash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password.');
    }

    const profile = this.getProfileById(row.id);
    if (!profile) {
      throw new HttpError(404, 'Associated profile not found.');
    }

    const token = signSessionToken(profile.id, profile.role, sessionSecret);
    return { profile, token };
  }

  requestAccountRecovery(emailInput: string): { message: string; recoveryToken?: string } {
    const email = emailInput?.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new HttpError(400, 'A valid email address is required.');
    }

    const user = this.db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
      | { id: string }
      | undefined;
    const token = `rec-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

    if (user) {
      this.db
        .prepare(`
          INSERT INTO account_recovery_requests (id, email, token, created_at, expires_at)
          VALUES (?, ?, ?, ?, ?)
        `)
        .run(`req-${Date.now()}`, email, token, now.toISOString(), expiresAt);
    }

    return {
      message: 'If an account exists with this email, recovery instructions have been sent.',
      recoveryToken: user ? token : undefined,
    };
  }

  listAvailabilityWindows(
    volunteerId: string,
    requesterId: string = volunteerId
  ): AvailabilityWindow[] {
    if (requesterId !== volunteerId) {
      throw new HttpError(403, 'Unauthorized: you can only view your own availability windows.');
    }
    const rows = this.db
      .prepare('SELECT * FROM availability_windows WHERE volunteer_id = ? ORDER BY created_at DESC')
      .all(volunteerId) as unknown as AvailabilityRow[];
    return rows.map(mapAvailability);
  }

  createAvailabilityWindow(
    volunteerId: string,
    input: CreateAvailabilityInput
  ): AvailabilityWindow {
    const vol = this.getProfileById(volunteerId);
    if (!vol || vol.role !== 'volunteer') {
      throw new HttpError(403, 'Only volunteer accounts can save availability windows.');
    }
    const validationErrors = validateAvailabilityWindowInput(input);
    if (validationErrors.start_time || validationErrors.end_time) {
      throw new HttpError(
        400,
        validationErrors.end_time ?? validationErrors.start_time ?? 'Invalid window.'
      );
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

    this.db
      .prepare(
        `
        INSERT INTO availability_windows (
          id, volunteer_id, day_of_week, start_time, end_time, city, notify_matching, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        created.id,
        created.volunteer_id,
        created.day_of_week,
        created.start_time,
        created.end_time,
        created.city,
        created.notify_matching ? 1 : 0,
        created.created_at
      );

    return created;
  }

  setAvailabilityWindowNotify(
    windowId: string,
    volunteerId: string,
    notifyMatching: boolean
  ): AvailabilityWindow {
    const row = this.db
      .prepare('SELECT * FROM availability_windows WHERE id = ?')
      .get(windowId) as AvailabilityRow | undefined;
    if (!row) {
      throw new HttpError(404, 'Availability window not found.');
    }
    if (row.volunteer_id !== volunteerId) {
      throw new HttpError(403, 'Unauthorized: you can only update your own availability windows.');
    }

    this.db
      .prepare('UPDATE availability_windows SET notify_matching = ? WHERE id = ?')
      .run(notifyMatching ? 1 : 0, windowId);
    const updated = this.db
      .prepare('SELECT * FROM availability_windows WHERE id = ?')
      .get(windowId) as unknown as AvailabilityRow;
    return mapAvailability(updated);
  }

  deleteAvailabilityWindow(windowId: string, volunteerId: string): void {
    const row = this.db
      .prepare('SELECT volunteer_id FROM availability_windows WHERE id = ?')
      .get(windowId) as { volunteer_id: string } | undefined;
    if (!row) {
      throw new HttpError(404, 'Availability window not found.');
    }
    if (row.volunteer_id !== volunteerId) {
      throw new HttpError(403, 'Unauthorized: you can only delete your own availability windows.');
    }
    this.db.prepare('DELETE FROM availability_windows WHERE id = ?').run(windowId);
  }

  getReminderPreferences(userId: string, requesterId: string = userId): ReminderPreferences {
    if (requesterId !== userId) {
      throw new HttpError(403, 'Unauthorized: you can only read your own reminder preferences.');
    }
    const existing = this.db
      .prepare('SELECT * FROM reminder_preferences WHERE user_id = ?')
      .get(userId) as ReminderRow | undefined;
    if (existing) {
      return {
        user_id: existing.user_id,
        in_app_enabled: Boolean(existing.in_app_enabled),
        email_opt_in: Boolean(existing.email_opt_in),
        updated_at: existing.updated_at,
      };
    }

    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        'INSERT INTO reminder_preferences (user_id, in_app_enabled, email_opt_in, updated_at) VALUES (?, 1, 0, ?)'
      )
      .run(userId, nowIso);
    return {
      user_id: userId,
      in_app_enabled: true,
      email_opt_in: false,
      updated_at: nowIso,
    };
  }

  updateReminderPreferences(
    userId: string,
    emailOptIn: boolean,
    requesterId: string = userId
  ): ReminderPreferences {
    if (requesterId !== userId) {
      throw new HttpError(403, 'Unauthorized: you can only update your own reminder preferences.');
    }
    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `
        INSERT INTO reminder_preferences (user_id, in_app_enabled, email_opt_in, updated_at)
        VALUES (?, 1, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          email_opt_in = excluded.email_opt_in,
          updated_at = excluded.updated_at
      `
      )
      .run(userId, emailOptIn ? 1 : 0, nowIso);

    return {
      user_id: userId,
      in_app_enabled: true,
      email_opt_in: emailOptIn,
      updated_at: nowIso,
    };
  }

  deleteAccountAndData(
    userId: string,
    requesterId: string = userId
  ): { deletedProfileId: string; remainingProfilesCount: number } {
    if (requesterId !== userId) {
      throw new HttpError(403, 'Unauthorized: you can only delete your own account and data.');
    }
    return this.runInTransaction(() => {
      const profile = this.getProfileById(userId);
      if (!profile) {
        throw new HttpError(404, 'Profile not found.');
      }
      const nowIso = new Date().toISOString();

      if (profile.role === 'student') {
        const ownedRows = this.db
          .prepare('SELECT id, exam_name FROM exam_requests WHERE student_id = ?')
          .all(userId) as Array<{ id: string; exam_name: string }>;
        for (const r of ownedRows) {
          const claimRows = this.db
            .prepare(
              "SELECT volunteer_id FROM claims WHERE request_id = ? AND status IN ('accepted', 'standby', 'pending')"
            )
            .all(r.id) as Array<{ volunteer_id: string }>;
          for (const c of claimRows) {
            this.insertAlertSync(
              c.volunteer_id,
              `The exam request "${r.exam_name}" was removed after the student deleted their account.`,
              nowIso
            );
          }
        }
      } else if (profile.role === 'volunteer') {
        const volClaims = (
          this.db
            .prepare("SELECT * FROM claims WHERE volunteer_id = ? AND status = 'accepted'")
            .all(userId) as unknown as ClaimRow[]
        ).map(mapClaim);

        for (const claim of volClaims) {
          const reqRow = this.db
            .prepare("SELECT * FROM exam_requests WHERE id = ? AND status = 'matched'")
            .get(claim.request_id) as RequestRow | undefined;
          if (!reqRow) continue;

          const req = mapRequest(reqRow);
          const reqClaims = (
            this.db.prepare('SELECT * FROM claims WHERE request_id = ?').all(req.id) as unknown as ClaimRow[]
          ).map(mapClaim);

          const { updatedRequest, updatedClaims, promotedStandbyClaim } =
            applyWithdrawClaimTransition(
              req,
              reqClaims,
              claim.id,
              'Volunteer deleted their account',
              nowIso,
              (standbyVolId) => {
                const standbyAccepted = this.getVolunteerAcceptedRequestsSync(standbyVolId);
                return checkVolunteerClaimConflict(req, standbyAccepted) === null;
              }
            );

          this.db
            .prepare('UPDATE exam_requests SET status = ? WHERE id = ?')
            .run(updatedRequest.status, updatedRequest.id);
          const updateClaimStmt = this.db.prepare(
            'UPDATE claims SET status = ?, withdraw_reason = ?, decided_at = ? WHERE id = ?'
          );
          for (const c of updatedClaims) {
            updateClaimStmt.run(c.status, c.withdraw_reason, c.decided_at, c.id);
          }

          if (promotedStandbyClaim) {
            const promotedVol = this.getProfileById(promotedStandbyClaim.volunteer_id);
            this.insertAlertSync(
              req.student_id,
              `Your matched scribe deleted their account. Standby scribe ${
                promotedVol?.display_name ?? 'backup volunteer'
              } was automatically promoted to accepted for "${req.exam_name}".`,
              nowIso
            );
            this.insertAlertSync(
              promotedStandbyClaim.volunteer_id,
              `Promoted from standby: You are now the confirmed scribe for "${req.exam_name}".`,
              nowIso
            );
          } else {
            this.insertAlertSync(
              req.student_id,
              `Your matched scribe deleted their account. "${req.exam_name}" has been re-opened to volunteers.`,
              nowIso
            );
          }
        }
      }

      // Cascade delete removes contact_details, availability_windows, reminder_preferences,
      // in_app_alerts, feedback, problem_reports, and user-owned requests/claims
      this.db.prepare('DELETE FROM profiles WHERE id = ?').run(userId);
      const remaining = this.db.prepare('SELECT COUNT(*) as cnt FROM profiles').get() as { cnt: number };
      return {
        deletedProfileId: userId,
        remainingProfilesCount: remaining.cnt,
      };
    });
  }
}
