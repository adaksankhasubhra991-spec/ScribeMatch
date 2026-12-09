import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  resolveSessionSecret,
  signSessionToken,
  verifySessionToken,
} from './auth.ts';
import { HttpError, ScribeMatchDatabase } from './db.ts';
import type {
  CreateAvailabilityInput,
  CreateRequestInput,
  ProblemReport,
  Profile,
  RequestFilters,
  SubmitFeedbackInput,
  UpdateProfilePreferencesInput,
  UserRole,
} from '../src/types/schema.ts';

interface AuthenticatedRequest extends Request {
  authProfile?: Profile;
}

function asNonEmptyString(val: unknown): string | null {
  return typeof val === 'string' ? val : null;
}

function asBoolean(val: unknown, fallback = false): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

export function createApiRouter(db: ScribeMatchDatabase, sessionSecret: string = resolveSessionSecret()) {
  const router = express.Router();
  router.use(express.json({ limit: '256kb' }));

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please select a demo account.' });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const payload = verifySessionToken(token, sessionSecret);
    if (!payload) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    const profile = db.getProfileById(payload.sub);
    if (!profile) {
      res.status(401).json({ error: 'Account no longer exists in this session.' });
      return;
    }
    req.authProfile = profile;
    next();
  };

  router.get('/health', (_req, res) => {
    res.json({ ok: true, storage: 'sqlite' });
  });

  // Demo Auth endpoint (replaces Amplify Auth sign-in / role switch; returns in-memory Bearer token)
  router.post('/auth/session', (req, res, next) => {
    try {
      const profileId = asNonEmptyString(req.body?.profileId);
      if (!profileId) {
        throw new HttpError(400, 'profileId is required.');
      }
      const profile = db.getProfileById(profileId);
      if (!profile) {
        throw new HttpError(404, 'Demo profile not found.');
      }
      const token = signSessionToken(profile.id, profile.role, sessionSecret);
      res.json({ token, profile });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/register', (req, res, next) => {
    try {
      const body = req.body ?? {};
      const result = db.registerUser(body, sessionSecret);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/login', (req, res, next) => {
    try {
      const body = req.body ?? {};
      const result = db.loginUser(body, sessionSecret);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/recover', (req, res, next) => {
    try {
      const email = asNonEmptyString(req.body?.email);
      if (!email) {
        throw new HttpError(400, 'Email is required.');
      }
      const result = db.requestAccountRecovery(email);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Public onboarding profile list (never includes contact_details)
  router.get('/profiles', (req, res, next) => {
    try {
      const roleParam = req.query.role;
      const role =
        roleParam === 'student' || roleParam === 'volunteer' || roleParam === 'coordinator'
          ? (roleParam as UserRole)
          : undefined;
      res.json(db.listDemoProfiles(role));
    } catch (err) {
      next(err);
    }
  });

  router.get('/profiles/:id', (req, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id) throw new HttpError(400, 'Invalid profile ID.');
      const profile = db.getProfileById(id);
      if (!profile) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }
      res.json(profile);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/profiles/:id/safeguards', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      const patch = {
        is_minor_guardian_account:
          typeof req.body?.is_minor_guardian_account === 'boolean'
            ? req.body.is_minor_guardian_account
            : undefined,
        guardian_name:
          req.body?.guardian_name === null || typeof req.body?.guardian_name === 'string'
            ? req.body.guardian_name
            : undefined,
        is_adult_confirmed:
          typeof req.body?.is_adult_confirmed === 'boolean'
            ? req.body.is_adult_confirmed
            : undefined,
      };
      const updated = db.updateDemoProfileSafeguards(id, patch, req.authProfile.id);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/profiles/:id/preferences', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      const body = req.body ?? {};
      const input: UpdateProfilePreferencesInput = {
        city: typeof body.city === 'string' ? body.city : null,
        languages: Array.isArray(body.languages)
          ? body.languages.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        subjects: Array.isArray(body.subjects)
          ? body.subjects.filter((x: unknown): x is string => typeof x === 'string')
          : [],
        education_level: typeof body.education_level === 'string' ? body.education_level : null,
      };
      const updated = db.updateProfilePreferences(id, input, req.authProfile.id);
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/profiles/:id', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      const result = db.deleteAccountAndData(id, req.authProfile.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/requests/open', (req, res, next) => {
    try {
      const filters: RequestFilters = {
        query: asNonEmptyString(req.query.query) ?? undefined,
        city: asNonEmptyString(req.query.city) ?? undefined,
        language: asNonEmptyString(req.query.language) ?? undefined,
        subject: asNonEmptyString(req.query.subject) ?? undefined,
        dateFrom: asNonEmptyString(req.query.dateFrom) ?? undefined,
        dateTo: asNonEmptyString(req.query.dateTo) ?? undefined,
        eligibleOnly: req.query.eligibleOnly === 'true',
        matchesAvailabilityOnly: req.query.matchesAvailabilityOnly === 'true',
        within72Hours: req.query.within72Hours === 'true',
        sortBy: req.query.sortBy === 'soonest' ? 'soonest' : 'best_fit',
      };

      let viewerId: string | undefined;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const payload = verifySessionToken(authHeader.slice('Bearer '.length).trim(), sessionSecret);
        if (payload) {
          viewerId = payload.sub;
        }
      }
      res.json(db.listOpenRequests(filters, viewerId));
    } catch (err) {
      next(err);
    }
  });

  router.get('/requests/mine', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const studentId = asNonEmptyString(req.query.studentId) ?? req.authProfile.id;
      res.json(db.listStudentRequests(studentId, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.get('/requests/:id', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      res.json(db.getRequestDetail(id, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const body = req.body ?? {};
      const input: CreateRequestInput = {
        exam_name: asNonEmptyString(body.exam_name) ?? '',
        subject: asNonEmptyString(body.subject) ?? '',
        language: asNonEmptyString(body.language) ?? '',
        level: asNonEmptyString(body.level) ?? '',
        date: asNonEmptyString(body.date) ?? '',
        start_time: asNonEmptyString(body.start_time) ?? '',
        end_time: asNonEmptyString(body.end_time) ?? '',
        venue_name: asNonEmptyString(body.venue_name) ?? '',
        venue_city: asNonEmptyString(body.venue_city) ?? '',
        notes: asNonEmptyString(body.notes) ?? '',
        eligibility_note: asNonEmptyString(body.eligibility_note) ?? '',
        guardian_managed: asBoolean(body.guardian_managed, false),
      };
      if (
        !input.exam_name.trim() ||
        !input.subject.trim() ||
        !input.language.trim() ||
        !input.date.trim() ||
        !input.start_time.trim() ||
        !input.end_time.trim() ||
        !input.venue_name.trim() ||
        !input.venue_city.trim()
      ) {
        throw new HttpError(400, 'All required exam request fields must be provided.');
      }
      const created = db.createRequest(req.authProfile.id, input);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests/:id/cancel', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      const reason = asNonEmptyString(req.body?.reason) ?? '';
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      res.json(db.cancelRequest(id, req.authProfile.id, reason));
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests/:id/claims', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      const eligibilityConfirmed = asBoolean(req.body?.eligibilityConfirmed, false);
      const claim = db.claimRequest(id, req.authProfile.id, eligibilityConfirmed);
      res.status(201).json(claim);
    } catch (err) {
      next(err);
    }
  });

  router.post('/claims/:id/accept', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      res.json(db.acceptClaim(id, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/claims/:id/decline', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      res.json(db.declineClaim(id, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/claims/:id/withdraw', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      const reason = asNonEmptyString(req.body?.reason) ?? '';
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      res.json(db.withdrawClaim(id, req.authProfile.id, reason));
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests/:id/complete', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      res.json(db.markRequestCompleted(id, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/requests/:id/feedback', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      const input: SubmitFeedbackInput = {
        on_time: asBoolean(req.body?.on_time, false),
        followed_instructions: asBoolean(req.body?.followed_instructions, false),
        would_work_again: asBoolean(req.body?.would_work_again, false),
      };
      res.status(201).json(db.submitFeedback(id, req.authProfile.id, input));
    } catch (err) {
      next(err);
    }
  });

  router.get('/schedule', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const userId = asNonEmptyString(req.query.userId) ?? req.authProfile.id;
      const role = req.query.role === 'volunteer' ? 'volunteer' : 'student';
      res.json(db.getMySchedule(userId, role, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.get('/alerts', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const userId = asNonEmptyString(req.query.userId) ?? req.authProfile.id;
      res.json(db.listMyAlerts(userId, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/alerts/:id/dismiss', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      db.dismissAlert(id, req.authProfile.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/alerts/dismiss-all', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const userId = asNonEmptyString(req.body?.userId) ?? req.authProfile.id;
      res.json(db.dismissAllAlerts(userId, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/reports', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const requestId = asNonEmptyString(req.body?.request_id);
      const category = req.body?.category;
      const details = asNonEmptyString(req.body?.details) ?? '';
      const validCat =
        category === 'safety' ||
        category === 'no_show_risk' ||
        category === 'eligibility' ||
        category === 'other'
          ? (category as ProblemReport['category'])
          : 'other';
      if (!requestId) throw new HttpError(400, 'request_id is required.');
      const report = db.reportProblem({
        request_id: requestId,
        reported_by_id: req.authProfile.id,
        category: validCat,
        details,
      });
      res.status(201).json(report);
    } catch (err) {
      next(err);
    }
  });

  router.get('/coordinator/overview', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      res.json(db.getCoordinatorOverview(req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/coordinator/volunteers/:id/verification',
    requireAuth,
    (req: AuthenticatedRequest, res, next) => {
      try {
        const volId = asNonEmptyString(req.params.id);
        if (!volId || !req.authProfile) throw new HttpError(400, 'Invalid request.');
        const verified = asBoolean(req.body?.verified, false);
        res.json(db.setVolunteerVerification(volId, req.authProfile.id, verified));
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/coordinator/audit-logs', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      res.json(db.listCoordinatorAuditLogs(req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.get('/availability', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const volunteerId = asNonEmptyString(req.query.volunteerId) ?? req.authProfile.id;
      res.json(db.listAvailabilityWindows(volunteerId, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/availability', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const body = req.body ?? {};
      const day = asNonEmptyString(body.day_of_week);
      const validDays = ['Any', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      if (!day || !validDays.includes(day)) {
        throw new HttpError(400, 'Invalid day_of_week.');
      }
      const input: CreateAvailabilityInput = {
        day_of_week: day as CreateAvailabilityInput['day_of_week'],
        start_time: asNonEmptyString(body.start_time) ?? '',
        end_time: asNonEmptyString(body.end_time) ?? '',
        city: asNonEmptyString(body.city) ?? '',
        notify_matching: asBoolean(body.notify_matching, true),
      };
      const created = db.createAvailabilityWindow(req.authProfile.id, input);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.patch('/availability/:id', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      const notify = asBoolean(req.body?.notify_matching, true);
      res.json(db.setAvailabilityWindowNotify(id, req.authProfile.id, notify));
    } catch (err) {
      next(err);
    }
  });

  router.delete('/availability/:id', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const id = asNonEmptyString(req.params.id);
      if (!id || !req.authProfile) throw new HttpError(400, 'Invalid request.');
      db.deleteAvailabilityWindow(id, req.authProfile.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/reminders/preferences', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const userId = asNonEmptyString(req.query.userId) ?? req.authProfile.id;
      res.json(db.getReminderPreferences(userId, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.put('/reminders/preferences', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.authProfile) throw new HttpError(401, 'Unauthorized.');
      const emailOptIn = asBoolean(req.body?.email_opt_in, false);
      res.json(db.updateReminderPreferences(req.authProfile.id, emailOptIn, req.authProfile.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/demo/reset', (_req, res, next) => {
    try {
      db.reset();
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Centralized error handler returning clean JSON messages without stack traces
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return router;
}
