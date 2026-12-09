import { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileText,
  Flag,
  History,
  MapPin,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { formatExamDateTime } from '../logic/time';
import type { CoordinatorAuditLog, CoordinatorOverview } from '../types/schema';
import { EmptyState, ErrorBanner, LoadingCards } from './StateFeedback';

interface CoordinatorDashboardViewProps {
  overview: CoordinatorOverview | null;
  auditLogs?: CoordinatorAuditLog[];
  headingText: string;
  signedInPrefix?: string;
  privacyHeading?: string;
  privacyDesc?: string;
  deleteAccountBtn?: string;
  loading: boolean;
  error: string | null;
  busyVolunteerId: string | null;
  onRetry: () => void;
  onToggleVerification: (volunteerId: string, verified: boolean) => Promise<void>;
  onRequestDeleteAccount?: () => void;
}

type DeadlineFilter = 'all' | 'urgent_72h' | 'within_7d';

export function CoordinatorDashboardView({
  overview,
  auditLogs = [],
  headingText,
  signedInPrefix = 'Signed in as',
  privacyHeading = 'Account & Data Deletion',
  privacyDesc = 'You can permanently delete your demo profile, contact details, availability windows, and active requests or claims from this session.',
  deleteAccountBtn = 'Delete my account & data',
  loading,
  error,
  busyVolunteerId,
  onRetry,
  onToggleVerification,
  onRequestDeleteAccount,
}: CoordinatorDashboardViewProps) {
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('all');

  if (loading) {
    return <LoadingCards count={3} label="Loading coordinator dashboard" />;
  }

  if (error || !overview) {
    return <ErrorBanner message={error ?? 'Could not load coordinator overview.'} onRetry={onRetry} />;
  }

  const verifiedCount = overview.volunteers.filter((v) => v.verified).length;
  const urgentUnfilled = overview.unfilledRequests.filter((u) => u.hoursUntilExam <= 72).length;
  const within7DaysCount = overview.unfilledRequests.filter((u) => u.hoursUntilExam <= 168).length;

  const filteredUnfilled = overview.unfilledRequests.filter((item) => {
    if (deadlineFilter === 'urgent_72h') return item.hoursUntilExam <= 72;
    if (deadlineFilter === 'within_7d') return item.hoursUntilExam <= 168;
    return true;
  });

  return (
    <section aria-labelledby="coordinator-heading" className="space-y-8">
      <div className="space-y-1">
        <h1 id="coordinator-heading" className="text-2xl sm:text-3xl font-bold">
          {headingText}
        </h1>
        <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
          {signedInPrefix} <span className="font-semibold">{overview.coordinator.display_name}</span> ·{' '}
          {overview.orgName}
        </p>
      </div>

      {/* Summary KPI strip (tabular numerals, hairline cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card rounded-xl p-5 space-y-1">
          <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--text-muted)' }}>
            Unfilled requests
          </p>
          <p className="text-2xl font-bold font-mono-tabular">{overview.unfilledRequests.length}</p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {urgentUnfilled} urgent within 72 hours
          </p>
        </div>

        <div className="surface-card rounded-xl p-5 space-y-1">
          <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--text-muted)' }}>
            Verified volunteers
          </p>
          <p className="text-2xl font-bold font-mono-tabular">
            {verifiedCount} / {overview.volunteers.length}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Approved by partner organizations
          </p>
        </div>

        <div className="surface-card rounded-xl p-5 space-y-1">
          <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--text-muted)' }}>
            Safety &amp; problem reports
          </p>
          <p className="text-2xl font-bold font-mono-tabular">{overview.recentReports.length}</p>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Submitted in this session
          </p>
        </div>
      </div>

      {/* Unfilled Requests by Deadline (P2 #17 Organization Dashboard) */}
      <section aria-labelledby="unfilled-heading" className="surface-card rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="space-y-1">
            <h2 id="unfilled-heading" className="text-xl font-bold">
              Unfilled Requests by Exam Deadline ({filteredUnfilled.length})
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Ordered soonest-first so coordinators can prioritize outreach before exam day.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter unfilled requests by deadline"
            className="inline-flex rounded-lg border border-slate-400 hc:border-white overflow-hidden shrink-0"
          >
            <button
              type="button"
              onClick={() => setDeadlineFilter('all')}
              aria-pressed={deadlineFilter === 'all'}
              className={`min-h-[44px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                deadlineFilter === 'all'
                  ? 'bg-blue-700 text-white hc:bg-yellow-400 hc:text-black'
                  : 'bg-white text-slate-900 hc:bg-black hc:text-white'
              }`}
            >
              All ({overview.unfilledRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setDeadlineFilter('urgent_72h')}
              aria-pressed={deadlineFilter === 'urgent_72h'}
              className={`min-h-[44px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap border-l border-slate-400 hc:border-white ${
                deadlineFilter === 'urgent_72h'
                  ? 'bg-blue-700 text-white hc:bg-yellow-400 hc:text-black'
                  : 'bg-white text-slate-900 hc:bg-black hc:text-white'
              }`}
            >
              Urgent ≤ 72h ({urgentUnfilled})
            </button>
            <button
              type="button"
              onClick={() => setDeadlineFilter('within_7d')}
              aria-pressed={deadlineFilter === 'within_7d'}
              className={`min-h-[44px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap border-l border-slate-400 hc:border-white ${
                deadlineFilter === 'within_7d'
                  ? 'bg-blue-700 text-white hc:bg-yellow-400 hc:text-black'
                  : 'bg-white text-slate-900 hc:bg-black hc:text-white'
              }`}
            >
              Within 7 days ({within7DaysCount})
            </button>
          </div>
        </div>

        {filteredUnfilled.length === 0 ? (
          <EmptyState
            title="No unfilled requests in this deadline window"
            description="Adjust the deadline filter above or check back when new exam requests are posted."
          />
        ) : (
          <ul className="divide-y divide-slate-200 hc:divide-neutral-700 border-t border-slate-200 hc:border-neutral-700">
            {filteredUnfilled.map(({ request, studentName, pendingClaimsCount, hoursUntilExam }) => {
              const { dateLabel, timeRangeLabel } = formatExamDateTime(
                request.start_at,
                request.end_at
              );
              const isUrgent = hoursUntilExam <= 72;
              const localVerifiedCount = overview.volunteers.filter(
                (v) =>
                  v.verified &&
                  v.city?.toLowerCase() === request.venue_city.toLowerCase() &&
                  v.languages.some((l) => l.toLowerCase() === request.language.toLowerCase())
              ).length;

              return (
                <li key={request.id} className="py-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold">{request.exam_name}</h3>
                    {isUrgent ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--status-warn-bg)',
                          color: 'var(--status-warn-text)',
                          borderColor: 'var(--status-warn-border)',
                        }}
                      >
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Urgent: {Math.max(1, hoursUntilExam)}h left</span>
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--status-success-bg)',
                          color: 'var(--status-success-text)',
                          borderColor: 'var(--status-success-border)',
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{Math.round(hoursUntilExam / 24)}d until exam</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {request.subject} · {request.language} · Student: {studentName} ·{' '}
                    {pendingClaimsCount} pending {pendingClaimsCount === 1 ? 'claim' : 'claims'} ·{' '}
                    {localVerifiedCount} local verified{' '}
                    {localVerifiedCount === 1 ? 'scribe' : 'scribes'}
                  </p>
                  <p className="text-xs sm:text-sm font-mono-tabular flex flex-wrap items-center gap-x-4 gap-y-1" style={{ color: 'var(--text-muted)' }}>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {dateLabel} · {timeRangeLabel}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{request.venue_city}</span>
                    </span>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Volunteer Verification Queue */}
      <section aria-labelledby="vol-verification-heading" className="surface-card rounded-xl p-6 space-y-4">
        <div className="space-y-1">
          <h2 id="vol-verification-heading" className="text-xl font-bold">
            Volunteer Verification ({overview.volunteers.length})
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Approving a volunteer adds an explicit &ldquo;Verified by {overview.orgName}&rdquo;
            label to their claims. Verification reflects organization vetting only—students still
            confirm exam-body eligibility.
          </p>
        </div>

        <ul className="divide-y divide-slate-200 hc:divide-neutral-700 border-t border-slate-200 hc:border-neutral-700">
          {overview.volunteers.map((vol) => {
            const isBusy = busyVolunteerId === vol.id;
            return (
              <li
                key={vol.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-base font-bold">{vol.display_name}</h3>
                    {vol.verified ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--status-success-bg)',
                          color: 'var(--status-success-text)',
                          borderColor: 'var(--status-success-border)',
                        }}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Verified</span>
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-primary)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        <span>Unverified</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {vol.city ?? 'City unspecified'} · Languages: {vol.languages.join(', ')} ·
                    Subjects: {vol.subjects.join(', ')}
                  </p>
                  <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    {vol.completed_exams_count} completed exams ·{' '}
                    {Math.round(vol.on_time_rate * 100)}% on-time feedback
                  </p>
                </div>

                <div className="shrink-0">
                  {vol.verified ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onToggleVerification(vol.id, false)}
                      className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm whitespace-nowrap"
                    >
                      <UserX className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{isBusy ? 'Updating...' : 'Revoke verification'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onToggleVerification(vol.id, true)}
                      className="btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm whitespace-nowrap"
                    >
                      <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{isBusy ? 'Approving...' : 'Approve verification'}</span>
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Safety & Problem Reports Queue */}
      <section aria-labelledby="reports-heading" className="surface-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Flag className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 id="reports-heading" className="text-xl font-bold">
            Safety &amp; Problem Reports ({overview.recentReports.length})
          </h2>
        </div>

        {overview.recentReports.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            No safety or coordination reports have been submitted in this demo session. Any issue
            submitted via &ldquo;Report a problem&rdquo; on a match page appears here for review.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 hc:divide-neutral-700 border-t border-slate-200 hc:border-neutral-700">
            {overview.recentReports.map((rep) => (
              <li key={rep.id} className="py-4 space-y-1">
                <p className="text-sm font-bold">
                  {rep.examName ?? 'Exam match'} · Category: {rep.category.replace('_', ' ')}
                </p>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {rep.details}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Reported by {rep.reporterName ?? 'Demo user'} ·{' '}
                  {new Date(rep.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Coordinator Audit Log & Vetting History */}
      <section aria-labelledby="audit-logs-heading" className="surface-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2 id="audit-logs-heading" className="text-xl font-bold">
            Audit Trail &amp; Verification History {auditLogs ? `(${auditLogs.length})` : ''}
          </h2>
        </div>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
          Immutable records of coordinator onboarding decisions. Never trust client-side claims or user-editable profile flags.
        </p>

        {(!auditLogs || auditLogs.length === 0) ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No audit records yet. Approving or revoking a volunteer verification logs an auditable entry here immediately.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 hc:divide-neutral-700 border-t border-slate-200 hc:border-neutral-700">
            {auditLogs.map((log) => (
              <li key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                        log.action === 'verified'
                          ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300'
                          : 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300'
                      }`}
                    >
                      {log.action === 'verified' ? 'Verified' : 'Revoked'}
                    </span>
                    <span className="font-bold text-main">{log.volunteer_name ?? 'Volunteer'}</span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Action taken by <span className="font-semibold">{log.coordinator_name ?? 'Coordinator'}</span>
                  </p>
                </div>

                <div className="text-xs sm:text-right font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {new Date(log.created_at).toLocaleString()}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {onRequestDeleteAccount && (
        <section aria-labelledby="coord-privacy-heading" className="surface-card rounded-xl p-6 space-y-3">
          <h2 id="coord-privacy-heading" className="text-lg font-bold">
            {privacyHeading}
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {privacyDesc}
          </p>
          <div>
            <button
              type="button"
              onClick={onRequestDeleteAccount}
              className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm"
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{deleteAccountBtn}</span>
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
