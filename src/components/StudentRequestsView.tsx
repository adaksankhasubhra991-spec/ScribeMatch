import { Bell, Calendar, ChevronRight, MapPin, Plus, ShieldCheck, X } from 'lucide-react';
import { formatExamDateTime } from '../logic/time';
import type { ClaimWithVolunteer, ExamRequest, InAppAlert, Profile } from '../types/schema';
import { EmptyState, ErrorBanner, LoadingCards } from './StateFeedback';
import { StatusLabel } from './StatusLabel';

interface StudentRequestsViewProps {
  profile: Profile;
  items: Array<{ request: ExamRequest; claims: ClaimWithVolunteer[] }>;
  alerts: InAppAlert[];
  headingText?: string;
  signedInPrefix?: string;
  newRequestBtnText?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onCreateNew: () => void;
  onSelectRequest: (requestId: string) => void;
  onDismissAlert: (alertId: string) => void;
  onDismissAllAlerts?: () => void;
}

export function StudentRequestsView({
  profile,
  items,
  alerts,
  headingText = 'My Exam Requests',
  signedInPrefix = 'Signed in as',
  newRequestBtnText = 'New exam request',
  loading,
  error,
  onRetry,
  onCreateNew,
  onSelectRequest,
  onDismissAlert,
  onDismissAllAlerts,
}: StudentRequestsViewProps) {
  return (
    <section aria-labelledby="student-requests-heading" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 id="student-requests-heading" className="text-2xl sm:text-3xl font-bold">
            {headingText}
          </h1>
          <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
            {signedInPrefix} <span className="font-semibold">{profile.display_name}</span>
            {profile.is_minor_guardian_account && profile.guardian_name
              ? ` · Managed by ${profile.guardian_name}`
              : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{newRequestBtnText}</span>
        </button>
      </div>

      {alerts.length > 0 && (
        <section aria-label="In-app alerts" className="space-y-2">
          {alerts.length > 1 && onDismissAllAlerts && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {alerts.length} in-app alerts
              </span>
              <button
                type="button"
                onClick={onDismissAllAlerts}
                className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs"
              >
                <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Dismiss all alerts ({alerts.length})</span>
              </button>
            </div>
          )}
          {alerts.map((alert) => (
            <div
              key={alert.id}
              role="status"
              className="surface-subtle flex items-start justify-between gap-3 rounded-xl p-4"
            >
              <div className="flex items-start gap-3">
                <Bell className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm font-medium">{alert.message}</p>
              </div>
              <button
                type="button"
                onClick={() => onDismissAlert(alert.id)}
                aria-label="Dismiss alert"
                className="btn-secondary flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </section>
      )}

      {loading ? (
        <LoadingCards count={3} label="Loading your exam requests" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={onRetry} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No exam requests yet"
          description="Post your upcoming exam details so verified volunteer scribes in your city and language can claim the slot."
          actionLabel="Post your first exam request"
          onAction={onCreateNew}
        />
      ) : (
        <ul className="space-y-4">
          {items.map(({ request, claims }) => {
            const { dateLabel, timeRangeLabel } = formatExamDateTime(
              request.start_at,
              request.end_at
            );
            const pendingCount = claims.filter((c) => c.status === 'pending').length;
            const acceptedClaim = claims.find((c) => c.status === 'accepted');
            const standbyClaim = claims.find((c) => c.status === 'standby');

            return (
              <li key={request.id} className="surface-card rounded-xl p-5 sm:p-6">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-lg font-bold">{request.exam_name}</h2>
                      <StatusLabel kind="request" status={request.status} />
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span>{request.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{request.language}</span>
                      {request.level && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{request.level}</span>
                        </>
                      )}
                      {request.guardian_managed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-medium">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Guardian-managed
                          </span>
                        </>
                      )}
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                        <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {dateLabel} · {timeRangeLabel}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {request.venue_name}, {request.venue_city}
                        </span>
                      </span>
                    </div>

                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      {request.status === 'matched' && acceptedClaim
                        ? `Matched scribe: ${acceptedClaim.volunteer.display_name}${
                            standbyClaim
                              ? ` · Backup standby: ${standbyClaim.volunteer.display_name}`
                              : ''
                          }`
                        : request.status === 'completed'
                        ? `Exam completed${
                            acceptedClaim ? ` with ${acceptedClaim.volunteer.display_name}` : ''
                          }`
                        : request.status === 'cancelled'
                        ? `Cancelled${request.cancel_reason ? `: ${request.cancel_reason}` : ''}`
                        : pendingCount > 0
                        ? `${pendingCount} volunteer ${
                            pendingCount === 1 ? 'claim' : 'claims'
                          } awaiting your review`
                        : 'No volunteer claims yet — visible to eligible volunteers'}
                    </p>
                  </div>

                  <div className="flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectRequest(request.id)}
                      className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm whitespace-nowrap shrink-0"
                    >
                      <span>View details &amp; claims</span>
                      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
