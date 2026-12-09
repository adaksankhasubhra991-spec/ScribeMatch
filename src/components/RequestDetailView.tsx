import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckSquare,
  Download,
  Flag,
  Lock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { formatExamDateTime } from '../logic/time';
import type {
  ProblemReport,
  Profile,
  RequestDetail,
  SubmitFeedbackInput,
} from '../types/schema';
import { downloadRequestIcs } from '../utils/icsDownload';
import { ReasonModal, ReportProblemModal } from './ActionModals';
import { ErrorBanner, LoadingCards } from './StateFeedback';
import { StatusLabel } from './StatusLabel';

interface RequestDetailViewProps {
  profile: Profile;
  detail: RequestDetail | null;
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onRetry: () => void;
  onClaimRequest: (requestId: string, eligibilityConfirmed: boolean) => Promise<void>;
  onAcceptClaim: (claimId: string) => Promise<void>;
  onDeclineClaim: (claimId: string) => Promise<void>;
  onWithdrawClaim: (claimId: string, reason: string) => Promise<void>;
  onCancelRequest: (requestId: string, reason: string) => Promise<void>;
  onMarkCompleted: (requestId: string) => Promise<void>;
  onSubmitFeedback: (requestId: string, input: SubmitFeedbackInput) => Promise<void>;
  onReportProblem: (
    requestId: string,
    category: ProblemReport['category'],
    details: string
  ) => Promise<void>;
  onAnnounce: (message: string) => void;
}

export function RequestDetailView({
  profile,
  detail,
  loading,
  error,
  onBack,
  onRetry,
  onClaimRequest,
  onAcceptClaim,
  onDeclineClaim,
  onWithdrawClaim,
  onCancelRequest,
  onMarkCompleted,
  onSubmitFeedback,
  onReportProblem,
  onAnnounce,
}: RequestDetailViewProps) {
  const [eligibilityChecked, setEligibilityChecked] = useState(false);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [fbOnTime, setFbOnTime] = useState(true);
  const [fbInstructions, setFbInstructions] = useState(true);
  const [fbWorkAgain, setFbWorkAgain] = useState(true);

  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const READINESS_ITEMS = [
    {
      id: 'venue',
      label: 'Confirmed exact exam venue gate or reception meeting point',
    },
    {
      id: 'calendar',
      label: 'Saved .ics calendar reminder or noted 30-minute early arrival',
    },
    {
      id: 'auth',
      label: 'Verified photo ID and exam-body scribe authorization rules',
    },
    {
      id: 'notes',
      label: 'Reviewed exam language, subject format, and reading notes',
    },
  ];

  const readinessKey = detail
    ? `scribematch_readiness:${detail.request.id}:${profile.id}`
    : null;

  const [readinessChecked, setReadinessChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!readinessKey) {
      setReadinessChecked({});
      return;
    }
    try {
      const raw = window.localStorage.getItem(readinessKey);
      setReadinessChecked(raw ? (JSON.parse(raw) as Record<string, boolean>) : {});
    } catch {
      setReadinessChecked({});
    }
  }, [readinessKey]);

  const toggleReadinessItem = (itemId: string) => {
    setReadinessChecked((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      if (readinessKey) {
        try {
          window.localStorage.setItem(readinessKey, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
      }
      return next;
    });
    onAnnounce('Updated exam-day readiness checklist.');
  };

  if (loading) {
    return <LoadingCards count={2} label="Loading exam request details" />;
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back</span>
        </button>
        <ErrorBanner message={error ?? 'Request not found.'} onRetry={onRetry} />
      </div>
    );
  }

  const { request, student, claims, myClaim, counterpartyContact, conflictCheck } = detail;
  const { dateLabel, timeRangeLabel } = formatExamDateTime(request.start_at, request.end_at);
  const isStudentOwner = profile.role === 'student' && request.student_id === profile.id;
  const acceptedClaim = claims.find((c) => c.status === 'accepted') ?? null;

  const handleVolunteerClaim = async () => {
    setActionError(null);
    setEligibilityError(null);

    if (request.eligibility_note && !eligibilityChecked) {
      setEligibilityError('Please confirm that you meet the exam-body eligibility note above.');
      return;
    }

    setBusyAction('claim');
    try {
      await onClaimRequest(request.id, eligibilityChecked || !request.eligibility_note);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to submit claim.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAccept = async (claimId: string) => {
    setActionError(null);
    setBusyAction(claimId);
    try {
      await onAcceptClaim(claimId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to accept claim.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDecline = async (claimId: string) => {
    setActionError(null);
    setBusyAction(claimId);
    try {
      await onDeclineClaim(claimId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to decline claim.');
    } finally {
      setBusyAction(null);
    }
  };

  const counterpartyName = isStudentOwner
    ? acceptedClaim?.volunteer.display_name
    : student.display_name;

  return (
    <section aria-labelledby="detail-heading" className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{profile.role === 'student' ? 'Back to My Requests' : 'Back to Open Requests'}</span>
        </button>

        <button
          type="button"
          onClick={() => setReportModalOpen(true)}
          className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm"
        >
          <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Report a problem</span>
        </button>
      </div>

      {/* Main exam summary */}
      <div className="surface-card rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <h1 id="detail-heading" className="text-2xl sm:text-3xl font-bold text-balance">
              {request.exam_name}
            </h1>
            <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
              {request.subject} · {request.language}
              {request.level ? ` · ${request.level}` : ''} · Posted by {student.display_name}
            </p>
          </div>
          <StatusLabel kind="request" status={request.status} />
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 hc:border-neutral-700">
          <div className="space-y-1 pt-2">
            <dt className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Date &amp; Time
            </dt>
            <dd className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm sm:text-base font-medium font-mono-tabular">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{dateLabel}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{timeRangeLabel}</span>
            </dd>
          </div>

          <div className="space-y-1 pt-2">
            <dt className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Exam Venue
            </dt>
            <dd className="inline-flex items-center gap-2 text-sm sm:text-base font-medium">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {request.venue_name}, {request.venue_city}
              </span>
            </dd>
          </div>
        </dl>

        {request.notes && (
          <div className="border-t border-slate-200 hc:border-neutral-700 pt-4 space-y-1">
            <h2 className="text-sm font-bold">Support notes</h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {request.notes}
            </p>
          </div>
        )}

        {request.eligibility_note && (
          <div className="border-t border-slate-200 hc:border-neutral-700 pt-4 space-y-1">
            <h2 className="text-sm font-bold">Exam-body eligibility note</h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {request.eligibility_note}
            </p>
          </div>
        )}

        {request.guardian_managed && (
          <p className="inline-flex items-center gap-2 text-sm font-medium">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Guardian-managed request (student under 18). Meetings take place only at the exam
              venue.
            </span>
          </p>
        )}

        {request.status === 'cancelled' && request.cancel_reason && (
          <div
            role="status"
            className="rounded-lg border p-4 text-sm font-medium"
            style={{
              backgroundColor: 'var(--status-error-bg)',
              color: 'var(--status-error-text)',
              borderColor: 'var(--status-error-border)',
            }}
          >
            Cancelled reason: {request.cancel_reason}
          </div>
        )}
      </div>

      {/* Contact Reveal Card — Strictly gated by acceptance */}
      <div className="surface-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Match Contact Details &amp; Calendar</h2>
          {request.status === 'matched' && (isStudentOwner || myClaim?.status === 'accepted') && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  downloadRequestIcs(request, counterpartyName);
                  onAnnounce(`Downloaded calendar reminder for ${request.exam_name}.`);
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Download .ics calendar</span>
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  setActionError(null);
                  setBusyAction('complete');
                  try {
                    await onMarkCompleted(request.id);
                  } catch (err) {
                    setActionError(
                      err instanceof Error ? err.message : 'Unable to mark exam completed.'
                    );
                  } finally {
                    setBusyAction(null);
                  }
                }}
                className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm whitespace-nowrap shrink-0"
              >
                <span>{busyAction === 'complete' ? 'Completing...' : 'Mark exam completed'}</span>
              </button>
            </div>
          )}
        </div>

        {counterpartyContact ? (
          <div
            className="rounded-xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--status-success-bg)',
              color: 'var(--status-success-text)',
              borderColor: 'var(--status-success-border)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold">
                Match confirmed — contact details released to the matched pair only
              </p>
              <span className="inline-flex items-center gap-1 rounded-md border border-current px-2 py-0.5 text-xs font-semibold">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Active match only · auto-hidden on completion</span>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="inline-flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-mono-tabular">{counterpartyContact.phone}</span>
              </div>
              <div className="inline-flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{counterpartyContact.email}</span>
              </div>
            </div>
            <p className="text-xs">
              Safety reminder: Meet only at {request.venue_name}. Contact details are hidden again
              once the exam is completed or cancelled.
            </p>
          </div>
        ) : (
          <div className="border-t border-slate-200 hc:border-neutral-700 pt-4 flex items-start gap-3 text-sm">
            <Lock className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p style={{ color: 'var(--text-secondary)' }}>
              {request.status === 'completed'
                ? 'This exam is marked completed. Per privacy policy, counterparty phone and email contact details have been removed from view.'
                : 'Phone and email contact details stay hidden until a claim is accepted, and are visible only to the matched student/guardian and accepted volunteer.'}
            </p>
          </div>
        )}
      </div>

      {/* Exam-Day Readiness Checklist (localStorage persisted on this device, $0 cost) */}
      {request.status === 'matched' && (isStudentOwner || myClaim?.status === 'accepted') && (
        <section aria-labelledby="readiness-heading" className="surface-card rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 id="readiness-heading" className="text-lg font-bold">
                Exam-Day Readiness Checklist
              </h2>
            </div>
            <span className="font-mono-tabular text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              {READINESS_ITEMS.filter((item) => readinessChecked[item.id]).length} of{' '}
              {READINESS_ITEMS.length} completed
            </span>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Saved locally on this browser for your matched exam coordination (zero sensitive data
            stored).
          </p>
          <ul className="space-y-2.5 border-t border-slate-200 hc:border-neutral-700 pt-4">
            {READINESS_ITEMS.map((item) => (
              <li key={item.id}>
                <label className="flex items-start gap-3 cursor-pointer text-sm font-medium min-h-[36px]">
                  <input
                    type="checkbox"
                    checked={Boolean(readinessChecked[item.id])}
                    onChange={() => toggleReadinessItem(item.id)}
                    className="mt-0.5 h-5 w-5 shrink-0"
                  />
                  <span
                    className={
                      readinessChecked[item.id] ? 'line-through opacity-75' : undefined
                    }
                  >
                    {item.label}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Post-Exam Feedback (P1 item 13) */}
      {request.status === 'completed' && (isStudentOwner || myClaim?.status === 'accepted') && (
        <div className="surface-card rounded-xl p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold">Post-Exam Feedback</h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Short structured feedback helps volunteers build a reliable track record.
            </p>
          </div>

          {detail.myFeedback ? (
            <div
              role="status"
              className="rounded-lg border p-4 space-y-2 text-sm"
              style={{
                backgroundColor: 'var(--status-success-bg)',
                color: 'var(--status-success-text)',
                borderColor: 'var(--status-success-border)',
              }}
            >
              <p className="font-bold">Thank you — your feedback has been recorded.</p>
              <p>
                On time: {detail.myFeedback.on_time ? 'Yes' : 'No'} · Followed instructions:{' '}
                {detail.myFeedback.followed_instructions ? 'Yes' : 'No'} · Would work together
                again: {detail.myFeedback.would_work_again ? 'Yes' : 'No'}
              </p>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setActionError(null);
                setBusyAction('feedback');
                try {
                  await onSubmitFeedback(request.id, {
                    on_time: fbOnTime,
                    followed_instructions: fbInstructions,
                    would_work_again: fbWorkAgain,
                  });
                } catch (err) {
                  setActionError(
                    err instanceof Error ? err.message : 'Unable to submit feedback.'
                  );
                } finally {
                  setBusyAction(null);
                }
              }}
              className="space-y-4 border-t border-slate-200 hc:border-neutral-700 pt-4"
            >
              <fieldset className="space-y-3">
                <legend className="text-sm font-bold">How did the exam session go?</legend>
                <div className="flex items-start gap-3">
                  <input
                    id="fb-on-time"
                    type="checkbox"
                    checked={fbOnTime}
                    onChange={(e) => setFbOnTime(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0"
                  />
                  <label htmlFor="fb-on-time" className="text-sm font-medium">
                    Arrived on time at the exam venue
                  </label>
                </div>

                <div className="flex items-start gap-3">
                  <input
                    id="fb-instructions"
                    type="checkbox"
                    checked={fbInstructions}
                    onChange={(e) => setFbInstructions(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0"
                  />
                  <label htmlFor="fb-instructions" className="text-sm font-medium">
                    Followed exam-hall &amp; reading/writing instructions clearly
                  </label>
                </div>

                <div className="flex items-start gap-3">
                  <input
                    id="fb-work-again"
                    type="checkbox"
                    checked={fbWorkAgain}
                    onChange={(e) => setFbWorkAgain(e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0"
                  />
                  <label htmlFor="fb-work-again" className="text-sm font-medium">
                    Would work together again
                  </label>
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={busyAction !== null}
                className="btn-primary rounded-lg px-5 py-2.5 text-sm"
              >
                {busyAction === 'feedback' ? 'Submitting feedback...' : 'Submit feedback'}
              </button>
            </form>
          )}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-xl border p-4 text-sm font-semibold"
          style={{
            backgroundColor: 'var(--status-error-bg)',
            color: 'var(--status-error-text)',
            borderColor: 'var(--status-error-border)',
          }}
        >
          {actionError}
        </div>
      )}

      {/* Student Claims Review & Cancel */}
      {isStudentOwner && (
        <div className="surface-card rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Volunteer Claims ({claims.length})</h2>
            {request.status !== 'cancelled' && request.status !== 'completed' && (
              <button
                type="button"
                onClick={() => setCancelModalOpen(true)}
                className="btn-secondary rounded-lg px-4 py-2 text-sm"
              >
                Cancel this request
              </button>
            )}
          </div>

          {claims.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              No volunteers have claimed this slot yet. Once volunteers apply, they will appear here
              ranked by language, subject, city, and verification status.
            </p>
          ) : (
            <ul className="divide-y divide-slate-200 hc:divide-neutral-700 border-t border-slate-200 hc:border-neutral-700">
              {claims.map((claim) => (
                <li key={claim.id} className="py-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-base font-bold">{claim.volunteer.display_name}</h3>
                        <StatusLabel kind="claim" status={claim.status} />
                      </div>
                      <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {claim.volunteer.city ?? 'City unspecified'} · Languages:{' '}
                        {claim.volunteer.languages.join(', ')} · Subjects:{' '}
                        {claim.volunteer.subjects.join(', ')}
                      </p>
                    </div>

                    {claim.ranking && (
                      <span className="font-mono-tabular text-sm font-bold">
                        Fit score: {claim.ranking.score}/100
                      </span>
                    )}
                  </div>

                  <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium">
                    <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {claim.volunteer.verified && claim.volunteer.org_name
                        ? `Verified by ${claim.volunteer.org_name}`
                        : 'Self-declared volunteer (not organization-verified)'}
                    </span>
                  </p>

                  {claim.ranking && claim.ranking.reasons.length > 0 && (
                    <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                      Why ranked here: {claim.ranking.reasons.join(' · ')}
                    </p>
                  )}

                  {claim.status === 'withdrawn' && claim.withdraw_reason && (
                    <p className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--status-error-text)' }}>
                      Withdrawn reason: {claim.withdraw_reason}
                    </p>
                  )}

                  {(claim.status === 'pending' ||
                    (claim.status === 'standby' && request.status === 'open')) &&
                    request.status === 'open' && (
                      <div className="flex flex-wrap gap-3 pt-1">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleAccept(claim.id)}
                          className="btn-primary rounded-lg px-4 py-2 text-sm"
                        >
                          {busyAction === claim.id
                            ? 'Accepting...'
                            : claim.status === 'standby'
                            ? 'Promote standby & reveal contact'
                            : 'Accept claim & reveal contact'}
                        </button>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleDecline(claim.id)}
                          className="btn-secondary rounded-lg px-4 py-2 text-sm"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Volunteer Claim / Conflict / Withdraw Panel */}
      {profile.role === 'volunteer' && (
        <div className="surface-card rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold">Your Scribe Claim</h2>

          {myClaim && myClaim.status !== 'withdrawn' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold">Current status:</span>
                <StatusLabel kind="claim" status={myClaim.status} />
              </div>

              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {myClaim.status === 'pending'
                  ? 'Your claim has been sent to the student/guardian for approval. Contact details will appear once accepted.'
                  : myClaim.status === 'accepted'
                  ? 'You are confirmed as the scribe for this exam. Please arrive 30 minutes early at the exam venue.'
                  : myClaim.status === 'standby'
                  ? 'You are held as the standby backup scribe. We will alert you in-app if the primary scribe withdraws.'
                  : 'Another volunteer was selected for this slot.'}
              </p>

              {(myClaim.status === 'pending' ||
                myClaim.status === 'accepted' ||
                myClaim.status === 'standby') &&
                request.status !== 'completed' &&
                request.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => setWithdrawModalOpen(true)}
                    className="btn-secondary rounded-lg px-4 py-2.5 text-sm"
                  >
                    Withdraw claim (reason required)
                  </button>
                )}
            </div>
          ) : request.status !== 'open' ? (
            <div className="space-y-3">
              {myClaim?.status === 'withdrawn' && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-semibold">Your previous claim:</span>
                  <StatusLabel kind="claim" status="withdrawn" />
                </div>
              )}
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {myClaim?.status === 'withdrawn' && request.status === 'matched'
                  ? 'You withdrew your claim for this exam. Another volunteer scribe is now matched to this slot.'
                  : myClaim?.status === 'withdrawn'
                  ? 'You withdrew your claim for this exam.'
                  : `This exam request is currently ${request.status} and is no longer accepting new claims.`}
              </p>
              {myClaim?.status === 'withdrawn' && myClaim.withdraw_reason && (
                <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                  Recorded withdrawal reason: {myClaim.withdraw_reason}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {conflictCheck && conflictCheck.conflictWith && (
                <div
                  role="alert"
                  className="rounded-xl border p-4 space-y-1.5"
                  style={{
                    backgroundColor: 'var(--status-error-bg)',
                    color: 'var(--status-error-text)',
                    borderColor: 'var(--status-error-border)',
                  }}
                >
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Cannot claim: overlapping exam slot</span>
                  </div>
                  <p className="text-sm">
                    You already hold an accepted match for{' '}
                    <strong>{conflictCheck.conflictWith.exam_name}</strong> (
                    {conflictCheck.conflictWith.venue_city}) during this time. Volunteers cannot
                    hold two overlapping accepted slots.
                  </p>
                </div>
              )}

              {conflictCheck && !conflictCheck.conflictWith && !conflictCheck.eligible && (
                <div
                  role="status"
                  className="rounded-xl border p-4 space-y-1 text-sm"
                  style={{
                    backgroundColor: 'var(--status-warn-bg)',
                    color: 'var(--status-warn-text)',
                    borderColor: 'var(--status-warn-border)',
                  }}
                >
                  <p className="font-bold">Eligibility notice</p>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {conflictCheck.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {request.eligibility_note && !conflictCheck?.conflictWith && (
                <div className="space-y-2 surface-subtle rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <input
                      id="confirm-eligibility-rule"
                      type="checkbox"
                      checked={eligibilityChecked}
                      onChange={(e) => {
                        setEligibilityChecked(e.target.checked);
                        if (eligibilityError) setEligibilityError(null);
                      }}
                      aria-invalid={eligibilityError ? 'true' : 'false'}
                      aria-describedby={eligibilityError ? 'confirm-eligibility-err' : undefined}
                      className="mt-1 h-5 w-5 shrink-0"
                    />
                    <label htmlFor="confirm-eligibility-rule" className="text-sm">
                      I confirm I meet the student&apos;s stated exam-body eligibility rule above
                      and am 18 years or older.
                    </label>
                  </div>
                  {eligibilityError && (
                    <p
                      id="confirm-eligibility-err"
                      role="alert"
                      className="text-sm font-semibold"
                      style={{ color: 'var(--status-error-text)' }}
                    >
                      {eligibilityError}
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={busyAction !== null || Boolean(conflictCheck?.conflictWith)}
                onClick={handleVolunteerClaim}
                className="btn-primary rounded-lg px-5 py-2.5 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {busyAction === 'claim' ? 'Submitting claim...' : 'Claim this exam slot'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {myClaim && (
        <ReasonModal
          open={withdrawModalOpen}
          title="Withdraw your scribe claim"
          description={
            myClaim.status === 'accepted'
              ? 'Because you are the accepted scribe, withdrawing will automatically promote an eligible standby backup scribe (if available) or re-open this exam request and alert the student.'
              : 'Please let the student know why you are withdrawing your claim.'
          }
          fieldLabel="Reason for withdrawing"
          confirmLabel="Confirm withdrawal"
          onClose={() => setWithdrawModalOpen(false)}
          onConfirm={(reason) => onWithdrawClaim(myClaim.id, reason)}
        />
      )}

      <ReasonModal
        open={cancelModalOpen}
        title="Cancel this exam request"
        description="Cancelling will notify any matched or standby volunteer scribes and close this request."
        fieldLabel="Reason for cancelling"
        confirmLabel="Confirm cancellation"
        onClose={() => setCancelModalOpen(false)}
        onConfirm={(reason) => onCancelRequest(request.id, reason)}
      />

      <ReportProblemModal
        open={reportModalOpen}
        examName={request.exam_name}
        onClose={() => setReportModalOpen(false)}
        onSubmit={(category, details) => onReportProblem(request.id, category, details)}
      />
    </section>
  );
}
