import type {
  CandidateRankResult,
  ExamRequest,
  HardFilterResult,
  PublicProfile,
  RankingWeights,
  RequestFilters,
} from '../types/schema';
import { doTimeSlotsOverlap } from './time.ts';

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  subjectFamiliarity: 30,
  distanceToVenue: 25,
  verifiedByOrg: 20,
  completedHistory: 15,
  timeSinceLastMatch: 10,
};

/**
 * Hard filters from Section 9 of the PRD:
 * - Language matches the request
 * - No overlapping accepted slot for the volunteer
 * - Request is still open and in the future
 */
export function evaluateHardFilters(
  request: ExamRequest,
  volunteer: PublicProfile,
  volunteerAcceptedRequests: ExamRequest[],
  nowIso: string
): HardFilterResult {
  const reasons: string[] = [];
  let conflictWith: ExamRequest | null = null;

  if (request.status !== 'open') {
    reasons.push(`Request is currently ${request.status}, not open for new claims.`);
  }

  const nowMs = Date.parse(nowIso);
  const startMs = Date.parse(request.start_at);
  if (Number.isNaN(nowMs) || Number.isNaN(startMs) || startMs <= nowMs) {
    reasons.push('Exam start time is in the past.');
  }

  const normalizedReqLang = request.language.trim().toLowerCase();
  const speaksLanguage = volunteer.languages.some(
    (lang) => lang.trim().toLowerCase() === normalizedReqLang
  );
  if (!speaksLanguage) {
    reasons.push(
      `Language mismatch: request requires ${request.language}, your profile lists ${
        volunteer.languages.length > 0 ? volunteer.languages.join(', ') : 'none'
      }.`
    );
  }

  for (const accepted of volunteerAcceptedRequests) {
    if (accepted.id === request.id) {
      continue;
    }
    if (accepted.status === 'cancelled' || accepted.status === 'completed') {
      continue;
    }
    if (doTimeSlotsOverlap(request.start_at, request.end_at, accepted.start_at, accepted.end_at)) {
      conflictWith = accepted;
      reasons.push(
        `Time conflict with your accepted exam "${accepted.exam_name}" (${accepted.venue_city}).`
      );
      break;
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    conflictWith,
  };
}

/**
 * Filter open requests for the Volunteer Browse screen (Section 7 item 3).
 */
export function filterOpenRequests(
  requests: ExamRequest[],
  filters: RequestFilters,
  nowIso: string = new Date().toISOString()
): ExamRequest[] {
  const textQuery = filters.query?.trim().toLowerCase() ?? '';
  const cityQuery = filters.city?.trim().toLowerCase() ?? '';
  const subjectQuery = filters.subject?.trim().toLowerCase() ?? '';
  const languageQuery = filters.language?.trim().toLowerCase() ?? '';
  const dateFrom = filters.dateFrom?.trim() ?? '';
  const dateTo = filters.dateTo?.trim() ?? '';
  const nowMs = Date.parse(nowIso);
  const horizon72hMs = nowMs + 72 * 60 * 60 * 1000;

  return requests
    .filter((req) => req.status === 'open')
    .filter((req) => {
      if (textQuery) {
        const haystack = `${req.exam_name} ${req.subject} ${req.venue_name} ${req.venue_city} ${req.language}`.toLowerCase();
        if (!haystack.includes(textQuery)) {
          return false;
        }
      }
      if (cityQuery && req.venue_city.toLowerCase() !== cityQuery) {
        return false;
      }
      if (subjectQuery && !req.subject.toLowerCase().includes(subjectQuery)) {
        return false;
      }
      if (languageQuery && req.language.toLowerCase() !== languageQuery) {
        return false;
      }
      if (filters.within72Hours) {
        const startMs = Date.parse(req.start_at);
        if (Number.isNaN(startMs) || startMs < nowMs || startMs > horizon72hMs) {
          return false;
        }
      }
      const reqDate = req.start_at.slice(0, 10);
      if (dateFrom && reqDate < dateFrom) {
        return false;
      }
      if (dateTo && reqDate > dateTo) {
        return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
}

/**
 * Soft ranking score (0-100) from Section 9 of the PRD with plain-text reasons.
 */
export function calculateMatchScore(
  request: ExamRequest,
  volunteer: PublicProfile,
  nowIso: string,
  weights: RankingWeights = DEFAULT_RANKING_WEIGHTS
): CandidateRankResult {
  const reasons: string[] = [];
  let score = 0;

  // 1. Subject familiarity (default 30)
  const reqSubj = request.subject.trim().toLowerCase();
  const exactSubject = volunteer.subjects.some(
    (s) => s.trim().toLowerCase() === reqSubj
  );
  const partialSubject =
    !exactSubject &&
    volunteer.subjects.some(
      (s) =>
        s.trim().toLowerCase().includes(reqSubj) ||
        reqSubj.includes(s.trim().toLowerCase())
    );
  if (exactSubject) {
    score += weights.subjectFamiliarity;
    reasons.push(`Matches subject (${request.subject})`);
  } else if (partialSubject) {
    score += Math.round(weights.subjectFamiliarity * 0.5);
    reasons.push(`Related subject familiarity`);
  }

  // 2. City / Distance proxy (default 25)
  if (
    volunteer.city &&
    volunteer.city.trim().toLowerCase() === request.venue_city.trim().toLowerCase()
  ) {
    score += weights.distanceToVenue;
    reasons.push(`Same city (${request.venue_city})`);
  } else {
    reasons.push(`Different city (${volunteer.city ?? 'unspecified'})`);
  }

  // 3. Verified by an organization (default 20)
  if (volunteer.verified) {
    score += weights.verifiedByOrg;
    reasons.push(
      volunteer.org_name
        ? `Verified by ${volunteer.org_name}`
        : 'Verified by partner organization'
    );
  }

  // 4. Completed-exam history / on-time feedback (default 15)
  const historyRatio = Math.min(volunteer.completed_exams_count, 10) / 10;
  const onTimeFactor = Math.max(0, Math.min(1, volunteer.on_time_rate));
  const historyPoints = Math.round(
    weights.completedHistory * (0.6 * historyRatio + 0.4 * onTimeFactor)
  );
  score += historyPoints;
  if (volunteer.completed_exams_count > 0) {
    reasons.push(
      `${volunteer.completed_exams_count} completed ${
        volunteer.completed_exams_count === 1 ? 'exam' : 'exams'
      }`
    );
  } else {
    reasons.push('First-time volunteer');
  }

  // 5. Time since volunteer last matched — spread the load (default 10)
  if (!volunteer.last_matched_at) {
    score += weights.timeSinceLastMatch;
    reasons.push('Available to take first active slot');
  } else {
    const daysSince = Math.max(
      0,
      (Date.parse(nowIso) - Date.parse(volunteer.last_matched_at)) / (1000 * 60 * 60 * 24)
    );
    const freshnessRatio = Math.min(daysSince, 30) / 30;
    score += Math.round(weights.timeSinceLastMatch * freshnessRatio);
  }

  return {
    score: Math.min(100, Math.max(0, score)),
    reasons,
  };
}

/**
 * Deterministic comparator for ranking candidates with tie-breaking:
 * 1. Higher ranking score
 * 2. Verified status
 * 3. More completed exams
 * 4. Alphabetical display name
 */
export function rankCandidates<
  T extends { volunteer: PublicProfile; ranking: CandidateRankResult }
>(candidates: T[]): T[] {
  return [...candidates].sort((a, b) => {
    if (b.ranking.score !== a.ranking.score) {
      return b.ranking.score - a.ranking.score;
    }
    if (a.volunteer.verified !== b.volunteer.verified) {
      return a.volunteer.verified ? -1 : 1;
    }
    if (b.volunteer.completed_exams_count !== a.volunteer.completed_exams_count) {
      return b.volunteer.completed_exams_count - a.volunteer.completed_exams_count;
    }
    return a.volunteer.display_name.localeCompare(b.volunteer.display_name);
  });
}
