import { Calendar, ChevronRight, Download, Mail, MapPin, Phone, Printer, Trash2 } from 'lucide-react';
import { formatExamDateTime } from '../logic/time';
import type { Profile, ReminderPreferences, ScheduleItem } from '../types/schema';
import { downloadRequestIcs, downloadScheduleIcs } from '../utils/icsDownload';
import { EmptyState, ErrorBanner, LoadingCards } from './StateFeedback';
import { StatusLabel } from './StatusLabel';

interface ScheduleViewProps {
  profile: Profile;
  items: ScheduleItem[];
  reminderPrefs?: ReminderPreferences | null;
  headingText?: string;
  subtitleText?: string;
  privacyHeading?: string;
  privacyDesc?: string;
  deleteAccountBtn?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onExploreAction: () => void;
  onSelectRequest: (requestId: string) => void;
  onToggleEmailReminder?: (emailOptIn: boolean) => Promise<void>;
  onRequestDeleteAccount?: () => void;
  onAnnounce: (message: string) => void;
}

export function ScheduleView({
  profile,
  items,
  reminderPrefs,
  headingText = 'My Schedule',
  subtitleText = 'Upcoming matches within 7 days are highlighted first. Download a free .ics file for calendar reminders.',
  privacyHeading = 'Account & Data Deletion',
  privacyDesc = 'You can permanently delete your demo profile, contact details, availability windows, and active requests or claims from this session.',
  deleteAccountBtn = 'Delete my account & data',
  loading,
  error,
  onRetry,
  onExploreAction,
  onSelectRequest,
  onToggleEmailReminder,
  onRequestDeleteAccount,
  onAnnounce,
}: ScheduleViewProps) {
  const upcomingWithin7Days = items.filter((item) => item.isUpcomingSoon);
  const laterOrOther = items.filter((item) => !item.isUpcomingSoon);

  const renderCard = (item: ScheduleItem) => {
    const { request, claim, counterpartyName, counterpartyContact } = item;
    const { dateLabel, timeRangeLabel } = formatExamDateTime(request.start_at, request.end_at);
    const isMatched =
      request.status === 'matched' &&
      (profile.role === 'student' || claim?.status === 'accepted');

    return (
      <li key={`${request.id}-${claim?.id ?? 'stu'}`} className="surface-card rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-lg font-bold">{request.exam_name}</h3>
              {profile.role === 'volunteer' && claim ? (
                <StatusLabel kind="claim" status={claim.status} />
              ) : (
                <StatusLabel kind="request" status={request.status} />
              )}
            </div>

            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {request.subject} · {request.language} ·{' '}
              {profile.role === 'student' ? `Scribe: ${counterpartyName}` : `Student: ${counterpartyName}`}
            </p>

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
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 no-print">
            {isMatched && (
              <button
                type="button"
                onClick={() => {
                  downloadRequestIcs(request, counterpartyName);
                  onAnnounce(`Downloaded .ics calendar file for ${request.exam_name}.`);
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Download .ics</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectRequest(request.id)}
              className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm whitespace-nowrap shrink-0"
            >
              <span>Manage match</span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        {counterpartyContact && (
          <div
            className="rounded-lg border p-3.5 text-sm flex flex-wrap items-center gap-x-6 gap-y-2"
            style={{
              backgroundColor: 'var(--status-success-bg)',
              color: 'var(--status-success-text)',
              borderColor: 'var(--status-success-border)',
            }}
          >
            <span className="font-semibold">Matched contact (active match only):</span>
            <span className="inline-flex items-center gap-1.5 font-mono-tabular">
              <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{counterpartyContact.phone}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{counterpartyContact.email}</span>
            </span>
          </div>
        )}
      </li>
    );
  };

  const matchedCount = items.filter((item) => item.request.status === 'matched').length;

  return (
    <section aria-labelledby="schedule-heading" className="space-y-6">
      <div className="hidden print:block border border-black p-4 mb-4">
        <p className="text-base font-bold">
          ScribeMatch Exam-Day Coordination Sheet — {profile.display_name} ({profile.role})
        </p>
        <p className="text-xs">
          For exam-hall reference only. Counterparty contact details stay masked once exams complete.
        </p>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 id="schedule-heading" className="text-2xl sm:text-3xl font-bold">
            {headingText}
          </h1>
          <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
            {subtitleText}
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5 no-print shrink-0">
            {matchedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const exported = downloadScheduleIcs(items);
                  onAnnounce(
                    `Exported ${exported} matched ${
                      exported === 1 ? 'exam' : 'exams'
                    } into scribematch-matched-schedule.ics.`
                  );
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm whitespace-nowrap"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Export all matched (.ics)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                window.print();
              }}
              className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm whitespace-nowrap"
            >
              <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Print exam-day sheet</span>
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingCards count={3} label="Loading your schedule" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={onRetry} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No scheduled exams yet"
          description={
            profile.role === 'student'
              ? 'Post an exam request to match with a volunteer scribe.'
              : 'Browse open exam requests to claim a slot that fits your language and schedule.'
          }
          actionLabel={
            profile.role === 'student' ? 'Post exam request' : 'Browse open requests'
          }
          onAction={onExploreAction}
        />
      ) : (
        <div className="space-y-8">
          <section aria-labelledby="upcoming-7d-heading" className="space-y-4">
            <h2 id="upcoming-7d-heading" className="text-xl font-bold">
              Upcoming (within 7 days) — {upcomingWithin7Days.length}
            </h2>
            {upcomingWithin7Days.length === 0 ? (
              <p className="text-sm surface-subtle rounded-xl p-4" style={{ color: 'var(--text-secondary)' }}>
                No exams scheduled in the next 7 days.
              </p>
            ) : (
              <ul className="space-y-4">{upcomingWithin7Days.map(renderCard)}</ul>
            )}
          </section>

          {laterOrOther.length > 0 && (
            <section aria-labelledby="later-schedule-heading" className="space-y-4">
              <h2 id="later-schedule-heading" className="text-xl font-bold">
                Later &amp; Other Claims — {laterOrOther.length}
              </h2>
              <ul className="space-y-4">{laterOrOther.map(renderCard)}</ul>
            </section>
          )}
        </div>
      )}

      {reminderPrefs && onToggleEmailReminder && (
        <section
          aria-labelledby="schedule-reminder-heading"
          className="surface-card rounded-xl p-6 space-y-3 no-print"
        >
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 id="schedule-reminder-heading" className="text-lg font-bold">
              Reminder Preferences ($0 Free-Tier Guardrails)
            </h2>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            In-app notices and downloadable <code>.ics</code> calendar files provide 24-hour and
            2-hour reminders at $0 cost.
          </p>
          <div className="flex items-start gap-3">
            <input
              id="schedule-email-opt-in"
              type="checkbox"
              checked={reminderPrefs.email_opt_in}
              onChange={(e) => onToggleEmailReminder(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0"
            />
            <label htmlFor="schedule-email-opt-in" className="text-sm font-medium">
              Opt into optional free-tier email reminders before scheduled exams (disabled by
              default; no external emails sent in demo mode)
            </label>
          </div>
        </section>
      )}

      {onRequestDeleteAccount && (
        <section
          aria-labelledby="schedule-privacy-heading"
          className="surface-card rounded-xl p-6 space-y-3 no-print"
        >
          <h2 id="schedule-privacy-heading" className="text-lg font-bold">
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
