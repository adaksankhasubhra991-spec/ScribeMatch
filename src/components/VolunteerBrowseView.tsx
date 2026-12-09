import {
  AlertTriangle,
  Bell,
  Calendar,
  ChevronRight,
  Clock,
  FilterX,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { formatExamDateTime, isWithinDays } from '../logic/time';
import type {
  CandidateRankResult,
  Claim,
  ExamRequest,
  HardFilterResult,
  InAppAlert,
  Profile,
  PublicProfile,
  RequestFilters,
} from '../types/schema';
import { EmptyState, ErrorBanner, LoadingCards } from './StateFeedback';
import { StatusLabel } from './StatusLabel';

interface VolunteerBrowseItem {
  request: ExamRequest;
  student: PublicProfile;
  myClaim: Claim | null;
  eligibility: HardFilterResult | null;
  matchRank: CandidateRankResult | null;
  matchesAvailability?: boolean;
}

interface VolunteerBrowseViewProps {
  profile: Profile;
  items: VolunteerBrowseItem[];
  alerts: InAppAlert[];
  filters: RequestFilters;
  headingText?: string;
  subtitleText?: string;
  loading: boolean;
  error: string | null;
  onFiltersChange: (next: RequestFilters) => void;
  onRetry: () => void;
  onSelectRequest: (requestId: string) => void;
  onDismissAlert: (alertId: string) => void;
  onDismissAllAlerts?: () => void;
}

const CITIES = ['Bengaluru', 'Pune', 'Jaipur', 'Chennai', 'Hyderabad'];
const LANGUAGES = ['English', 'Hindi', 'Kannada', 'Tamil', 'Marathi', 'Telugu', 'Bengali'];

export function VolunteerBrowseView({
  profile,
  items,
  alerts,
  filters,
  headingText = 'Browse Open Exam Requests',
  subtitleText,
  loading,
  error,
  onFiltersChange,
  onRetry,
  onSelectRequest,
  onDismissAlert,
  onDismissAllAlerts,
}: VolunteerBrowseViewProps) {
  const hasActiveFilters = Boolean(
    filters.query ||
      filters.city ||
      filters.subject ||
      filters.language ||
      filters.dateFrom ||
      filters.dateTo ||
      filters.eligibleOnly ||
      filters.matchesAvailabilityOnly ||
      filters.within72Hours
  );

  const clearFilters = () => {
    onFiltersChange({ sortBy: filters.sortBy });
  };

  return (
    <section aria-labelledby="browse-heading" className="space-y-6">
      <div className="space-y-1">
        <h1 id="browse-heading" className="text-2xl sm:text-3xl font-bold">
          {headingText}
        </h1>
        <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
          {subtitleText ?? (
            <>
              Signed in as <span className="font-semibold">{profile.display_name}</span> ·{' '}
              {profile.city ?? 'All cities'} · Languages: {profile.languages.join(', ')}
            </>
          )}
        </p>
      </div>

      {alerts.length > 0 && (
        <section aria-label="Volunteer alerts" className="space-y-2">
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

      <section aria-label="Filter open exam requests" className="surface-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold">Search &amp; Filter Requests</h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="filter-sort" className="text-xs font-semibold whitespace-nowrap">
                Sort by
              </label>
              <select
                id="filter-sort"
                value={filters.sortBy ?? 'best_fit'}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    sortBy: e.target.value === 'soonest' ? 'soonest' : 'best_fit',
                  })
                }
                className="input-field rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="best_fit">Best match fit</option>
                <option value="soonest">Soonest exam</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="btn-secondary inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
              >
                <FilterX className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <label htmlFor="filter-query" className="block text-sm font-semibold">
              Keyword search
            </label>
            <div className="relative">
              <Search
                className="h-4 w-4 shrink-0 absolute left-3 top-3.5 pointer-events-none"
                style={{ color: 'var(--text-muted)' }}
                aria-hidden="true"
              />
              <input
                id="filter-query"
                type="search"
                value={filters.query ?? ''}
                placeholder="Exam, venue, city, or subject..."
                onChange={(e) =>
                  onFiltersChange({ ...filters, query: e.target.value || undefined })
                }
                className="input-field w-full rounded-lg !pl-9 pr-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="filter-city" className="block text-sm font-semibold">
              City
            </label>
            <select
              id="filter-city"
              value={filters.city ?? ''}
              onChange={(e) => onFiltersChange({ ...filters, city: e.target.value || undefined })}
              className="input-field w-full rounded-lg px-3 py-2 text-sm"
            >
              <option value="">All cities</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="filter-language" className="block text-sm font-semibold">
              Language
            </label>
            <select
              id="filter-language"
              value={filters.language ?? ''}
              onChange={(e) =>
                onFiltersChange({ ...filters, language: e.target.value || undefined })
              }
              className="input-field w-full rounded-lg px-3 py-2 text-sm"
            >
              <option value="">All languages</option>
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="filter-subject" className="block text-sm font-semibold">
              Subject
            </label>
            <input
              id="filter-subject"
              type="search"
              list="subject-suggestions"
              aria-describedby="filter-subject-hint"
              value={filters.subject ?? ''}
              onChange={(e) =>
                onFiltersChange({ ...filters, subject: e.target.value || undefined })
              }
              className="input-field w-full rounded-lg px-3 py-2 text-sm"
            />
            <datalist id="subject-suggestions">
              <option value="Mathematics" />
              <option value="Physics" />
              <option value="Chemistry" />
              <option value="Biology" />
              <option value="Economics" />
              <option value="History" />
              <option value="Computer Science" />
              <option value="English Literature" />
            </datalist>
            <p id="filter-subject-hint" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Type any subject, e.g. Physics
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="filter-date-from" className="block text-sm font-semibold">
              From date
            </label>
            <input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom ?? ''}
              onChange={(e) =>
                onFiltersChange({ ...filters, dateFrom: e.target.value || undefined })
              }
              className="input-field font-mono-tabular w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="filter-date-to" className="block text-sm font-semibold">
              To date
            </label>
            <input
              id="filter-date-to"
              type="date"
              value={filters.dateTo ?? ''}
              onChange={(e) =>
                onFiltersChange({ ...filters, dateTo: e.target.value || undefined })
              }
              className="input-field font-mono-tabular w-full rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-2 border-t border-slate-200 hc:border-neutral-700">
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-medium min-h-[36px]">
            <input
              id="filter-eligible-only"
              type="checkbox"
              checked={Boolean(filters.eligibleOnly)}
              onChange={(e) =>
                onFiltersChange({ ...filters, eligibleOnly: e.target.checked || undefined })
              }
              className="h-4 w-4 shrink-0"
            />
            <span>Eligible for me only</span>
          </label>

          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-medium min-h-[36px]">
            <input
              id="filter-availability-only"
              type="checkbox"
              checked={Boolean(filters.matchesAvailabilityOnly)}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  matchesAvailabilityOnly: e.target.checked || undefined,
                })
              }
              className="h-4 w-4 shrink-0"
            />
            <span>Fits my availability windows</span>
          </label>

          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-medium min-h-[36px]">
            <input
              id="filter-urgent-72h"
              type="checkbox"
              checked={Boolean(filters.within72Hours)}
              onChange={(e) =>
                onFiltersChange({ ...filters, within72Hours: e.target.checked || undefined })
              }
              className="h-4 w-4 shrink-0"
            />
            <span>Urgent (within 72 hours)</span>
          </label>
        </div>
      </section>

      {loading ? (
        <LoadingCards count={4} label="Loading open exam requests" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={onRetry} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No open requests match these filters"
          description={
            hasActiveFilters
              ? 'Try widening your date range or clearing the search, city, subject, language, or quick filters to see all available requests.'
              : 'There are currently no open exam requests waiting for scribes. Check back soon or review your upcoming schedule.'
          }
          actionLabel={hasActiveFilters ? 'Clear all filters' : undefined}
          onAction={hasActiveFilters ? clearFilters : undefined}
        />
      ) : (
        <div className="space-y-3">
          <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
            Showing {items.length} open {items.length === 1 ? 'request' : 'requests'}
          </p>

          <ul className="space-y-4">
            {items.map(({ request, student, myClaim, eligibility, matchRank, matchesAvailability }) => {
              const { dateLabel, timeRangeLabel } = formatExamDateTime(
                request.start_at,
                request.end_at
              );
              const hasConflict = Boolean(eligibility?.conflictWith);
              const isUrgent = isWithinDays(request.start_at, 3, new Date().toISOString());

              return (
                <li key={request.id} className="surface-card rounded-xl p-5 sm:p-6">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="text-lg font-bold">{request.exam_name}</h2>
                        {myClaim && <StatusLabel kind="claim" status={myClaim.status} />}
                        {isUrgent && (
                          <span
                            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-bold"
                            style={{
                              backgroundColor: 'var(--status-warn-bg)',
                              color: 'var(--status-warn-text)',
                              borderColor: 'var(--status-warn-border)',
                            }}
                          >
                            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Urgent (&le; 72h)</span>
                          </span>
                        )}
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
                        <span aria-hidden="true">·</span>
                        <span>Posted by {student.display_name}</span>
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

                      {matchesAvailability && !hasConflict && (
                        <p
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold"
                          style={{ color: 'var(--status-success-text)' }}
                        >
                          <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Fits your saved availability window</span>
                        </p>
                      )}

                      {matchRank && matchRank.reasons.length > 0 && (
                        <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                          Fit notes: {matchRank.reasons.join(' · ')}
                        </p>
                      )}

                      {hasConflict && eligibility?.conflictWith && (
                        <div
                          className="inline-flex items-start gap-2 rounded-lg border px-3 py-2 text-xs sm:text-sm font-semibold"
                          style={{
                            backgroundColor: 'var(--status-warn-bg)',
                            color: 'var(--status-warn-text)',
                            borderColor: 'var(--status-warn-border)',
                          }}
                        >
                          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>
                            Schedule conflict: overlaps your accepted exam &ldquo;
                            {eligibility.conflictWith.exam_name}&rdquo;.
                          </span>
                        </div>
                      )}

                      {!hasConflict && eligibility && !eligibility.eligible && (
                        <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--status-warn-text)' }}>
                          Note: {eligibility.reasons[0]}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectRequest(request.id)}
                        className="btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm whitespace-nowrap shrink-0"
                      >
                        <span>View details &amp; claim</span>
                        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
