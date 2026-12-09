import type { Claim, ClaimStatus, ExamRequest } from '../types/schema';
import { doTimeSlotsOverlap } from './time.ts';

const ALLOWED_CLAIM_TRANSITIONS: Record<ClaimStatus, ClaimStatus[]> = {
  pending: ['accepted', 'standby', 'declined', 'withdrawn'],
  standby: ['accepted', 'declined', 'withdrawn'],
  accepted: ['withdrawn'],
  declined: [],
  withdrawn: [],
};

export function canTransitionClaim(from: ClaimStatus, to: ClaimStatus): boolean {
  return ALLOWED_CLAIM_TRANSITIONS[from].includes(to);
}

export function validateWithdrawReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (!trimmed) {
    return 'Please provide a brief reason so the student and coordinator understand why this slot changed.';
  }
  if (trimmed.length < 8) {
    return 'Please enter at least 8 characters describing the reason.';
  }
  return null;
}

/**
 * Applies acceptance of one claim on a request:
 * - Target pending/standby claim becomes `accepted`
 * - One next-earliest pending claim (if any) becomes `standby` as a backup
 * - Remaining pending claims become `declined`
 * - Request becomes `matched`
 */
export function applyAcceptClaimTransition(
  request: ExamRequest,
  claimsForRequest: Claim[],
  targetClaimId: string,
  nowIso: string
): { updatedRequest: ExamRequest; updatedClaims: Claim[] } {
  const target = claimsForRequest.find((c) => c.id === targetClaimId);
  if (!target) {
    throw new Error('Claim not found for this request.');
  }
  if (!canTransitionClaim(target.status, 'accepted')) {
    throw new Error(`Cannot accept a claim with status "${target.status}".`);
  }
  if (request.status === 'cancelled' || request.status === 'completed') {
    throw new Error(`Cannot accept claims on a ${request.status} request.`);
  }

  let standbyAssigned = claimsForRequest.some(
    (c) => c.id !== targetClaimId && c.status === 'standby'
  );

  const sortedPendingIds = claimsForRequest
    .filter((c) => c.id !== targetClaimId && c.status === 'pending')
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .map((c) => c.id);

  const firstStandbyCandidateId = !standbyAssigned ? sortedPendingIds[0] : undefined;

  const updatedClaims = claimsForRequest.map((claim): Claim => {
    if (claim.id === targetClaimId) {
      return {
        ...claim,
        status: 'accepted',
        decided_at: nowIso,
      };
    }
    if (claim.status === 'pending') {
      if (claim.id === firstStandbyCandidateId) {
        standbyAssigned = true;
        return {
          ...claim,
          status: 'standby',
          decided_at: nowIso,
        };
      }
      return {
        ...claim,
        status: 'declined',
        decided_at: nowIso,
      };
    }
    return claim;
  });

  const updatedRequest: ExamRequest = {
    ...request,
    status: 'matched',
  };

  return { updatedRequest, updatedClaims };
}

/**
 * Checks if a volunteer can claim a request without overlapping any of their accepted slots.
 */
export function checkVolunteerClaimConflict(
  targetRequest: ExamRequest,
  volunteerAcceptedRequests: ExamRequest[]
): ExamRequest | null {
  for (const accepted of volunteerAcceptedRequests) {
    if (accepted.id === targetRequest.id) {
      continue;
    }
    if (accepted.status === 'cancelled' || accepted.status === 'completed') {
      continue;
    }
    if (
      doTimeSlotsOverlap(
        targetRequest.start_at,
        targetRequest.end_at,
        accepted.start_at,
        accepted.end_at
      )
    ) {
      return accepted;
    }
  }
  return null;
}

/**
 * Applies volunteer withdrawal on a claim (P0 item 8 + P1 item 10):
 * - Validates required reason
 * - Sets claim status to `withdrawn`
 * - If the withdrawn claim was `accepted`:
 *   - If an eligible standby claim exists (`canPromoteStandby` returns true), promotes it automatically to `accepted` and keeps the request `matched`.
 *   - Otherwise re-opens the request (`open`) and returns any standby volunteer IDs that could not be promoted.
 */
export function applyWithdrawClaimTransition(
  request: ExamRequest,
  claimsForRequest: Claim[],
  targetClaimId: string,
  reason: string,
  nowIso: string,
  canPromoteStandby: (volunteerId: string) => boolean = () => true
): {
  updatedRequest: ExamRequest;
  updatedClaims: Claim[];
  promotedStandbyClaim: Claim | null;
  standbyVolunteerIdsToAlert: string[];
} {
  const reasonError = validateWithdrawReason(reason);
  if (reasonError) {
    throw new Error(reasonError);
  }

  const target = claimsForRequest.find((c) => c.id === targetClaimId);
  if (!target) {
    throw new Error('Claim not found.');
  }
  if (!canTransitionClaim(target.status, 'withdrawn')) {
    throw new Error(`Cannot withdraw a claim with status "${target.status}".`);
  }

  const wasAccepted = target.status === 'accepted';

  let promotedClaimId: string | null = null;
  if (wasAccepted && request.status === 'matched') {
    const standbyCandidates = claimsForRequest
      .filter((c) => c.id !== targetClaimId && c.status === 'standby')
      .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    const eligibleStandby = standbyCandidates.find((c) => canPromoteStandby(c.volunteer_id));
    if (eligibleStandby) {
      promotedClaimId = eligibleStandby.id;
    }
  }

  const updatedClaims = claimsForRequest.map((claim): Claim => {
    if (claim.id === targetClaimId) {
      return {
        ...claim,
        status: 'withdrawn',
        withdraw_reason: reason.trim(),
        decided_at: nowIso,
      };
    }
    if (claim.id === promotedClaimId) {
      return {
        ...claim,
        status: 'accepted',
        decided_at: nowIso,
      };
    }
    return claim;
  });

  const promotedStandbyClaim = promotedClaimId
    ? updatedClaims.find((c) => c.id === promotedClaimId) ?? null
    : null;

  const standbyVolunteerIdsToAlert = wasAccepted
    ? updatedClaims.filter((c) => c.status === 'standby').map((c) => c.volunteer_id)
    : [];

  const updatedRequest: ExamRequest =
    wasAccepted && request.status === 'matched'
      ? {
          ...request,
          status: promotedStandbyClaim ? 'matched' : 'open',
        }
      : request;

  return {
    updatedRequest,
    updatedClaims,
    promotedStandbyClaim,
    standbyVolunteerIdsToAlert,
  };
}
