import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarClock, CheckCircle2, Mail, Plus, Save, Trash2, UserCheck } from 'lucide-react';
import { validateAvailabilityWindowInput } from '../logic/availability';
import type {
  AvailabilityDay,
  AvailabilityWindow,
  CreateAvailabilityInput,
  Profile,
  ReminderPreferences,
  UpdateProfilePreferencesInput,
} from '../types/schema';
import { EmptyState, ErrorBanner, LoadingCards } from './StateFeedback';

interface VolunteerAvailabilityViewProps {
  profile: Profile;
  windows: AvailabilityWindow[];
  reminderPrefs: ReminderPreferences | null;
  headingText?: string;
  subtitleText?: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onCreateWindow: (input: CreateAvailabilityInput) => Promise<void>;
  onToggleNotify: (windowId: string, notifyMatching: boolean) => Promise<void>;
  onDeleteWindow: (windowId: string) => Promise<void>;
  onToggleEmailReminder: (emailOptIn: boolean) => Promise<void>;
  onUpdatePreferences?: (input: UpdateProfilePreferencesInput) => Promise<void>;
}

const LANGUAGE_OPTIONS = [
  'English',
  'Hindi',
  'Kannada',
  'Tamil',
  'Marathi',
  'Telugu',
  'Bengali',
];

const DAYS: Array<{ value: AvailabilityDay; label: string }> = [
  { value: 'Any', label: 'Any day of the week' },
  { value: 'Mon', label: 'Monday' },
  { value: 'Tue', label: 'Tuesday' },
  { value: 'Wed', label: 'Wednesday' },
  { value: 'Thu', label: 'Thursday' },
  { value: 'Fri', label: 'Friday' },
  { value: 'Sat', label: 'Saturday' },
  { value: 'Sun', label: 'Sunday' },
];

export function VolunteerAvailabilityView({
  profile,
  windows,
  reminderPrefs,
  headingText = 'Availability Windows & Match Alerts',
  subtitleText,
  loading,
  error,
  onRetry,
  onCreateWindow,
  onToggleNotify,
  onDeleteWindow,
  onToggleEmailReminder,
  onUpdatePreferences,
}: VolunteerAvailabilityViewProps) {
  const [dayOfWeek, setDayOfWeek] = useState<AvailabilityDay>('Any');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('13:00');
  const [city, setCity] = useState(profile.city ?? '');
  const [notifyMatching, setNotifyMatching] = useState(true);

  const [prefCity, setPrefCity] = useState(profile.city ?? '');
  const [prefEducation, setPrefEducation] = useState(profile.education_level ?? '');
  const [prefLanguages, setPrefLanguages] = useState<string[]>(profile.languages);
  const [prefSubjectsText, setPrefSubjectsText] = useState(profile.subjects.join(', '));
  const [prefError, setPrefError] = useState<string | null>(null);
  const [prefSavedMsg, setPrefSavedMsg] = useState<string | null>(null);

  const [formErrors, setFormErrors] = useState<Partial<Record<'start_time' | 'end_time', string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const startRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPrefCity(profile.city ?? '');
    setPrefEducation(profile.education_level ?? '');
    setPrefLanguages(profile.languages);
    setPrefSubjectsText(profile.subjects.join(', '));
    setPrefError(null);
    setPrefSavedMsg(null);
  }, [profile.id, profile.city, profile.education_level, profile.languages, profile.subjects]);

  const handleToggleLanguage = (lang: string) => {
    setPrefError(null);
    setPrefSavedMsg(null);
    setPrefLanguages((prev) =>
      prev.includes(lang) ? prev.filter((item) => item !== lang) : [...prev, lang]
    );
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdatePreferences) return;
    setPrefError(null);
    setPrefSavedMsg(null);

    if (prefLanguages.length === 0) {
      setPrefError('Select at least one language you can read and write during exams.');
      return;
    }

    const subjects = Array.from(
      new Set(
        prefSubjectsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );

    setBusyId('prefs-save');
    try {
      await onUpdatePreferences({
        city: prefCity.trim() || null,
        education_level: prefEducation.trim() || null,
        languages: prefLanguages,
        subjects,
      });
      setPrefSavedMsg('Profile matching preferences updated.');
    } catch (err) {
      setPrefError(
        err instanceof Error ? err.message : 'Unable to save profile matching preferences.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const input: CreateAvailabilityInput = {
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      city,
      notify_matching: notifyMatching,
    };

    const nextErrors = validateAvailabilityWindowInput(input);
    setFormErrors(nextErrors);

    if (nextErrors.start_time) {
      startRef.current?.focus();
      return;
    }
    if (nextErrors.end_time) {
      endRef.current?.focus();
      return;
    }

    setBusyId('create');
    try {
      await onCreateWindow(input);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save availability window.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <LoadingCards count={2} label="Loading availability windows" />;
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={onRetry} />;
  }

  return (
    <section aria-labelledby="availability-heading" className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-1">
        <h1 id="availability-heading" className="text-2xl sm:text-3xl font-bold text-balance">
          {headingText}
        </h1>
        <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
          {subtitleText ?? (
            <>
              Signed in as <span className="font-semibold">{profile.display_name}</span> · Save
              times you can scribe so matching requests trigger an in-app alert.
            </>
          )}
        </p>
      </div>

      {/* Add Availability Window Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-labelledby="add-avail-heading"
        className="surface-card rounded-xl p-6 space-y-5"
      >
        <div className="space-y-1">
          <h2 id="add-avail-heading" className="text-lg font-bold">
            Add an availability window
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            New student requests in your languages ({profile.languages.join(', ')}) that fall within
            an active window will notify you automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="avail-day" className="block text-sm font-semibold">
              Day of week
            </label>
            <select
              id="avail-day"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value as AvailabilityDay)}
              className="input-field w-full rounded-lg px-3 py-2 text-sm"
            >
              {DAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="avail-start" className="block text-sm font-semibold">
              Start time <span aria-hidden="true">*</span>
            </label>
            <input
              ref={startRef}
              id="avail-start"
              type="time"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                if (formErrors.start_time) setFormErrors((p) => ({ ...p, start_time: undefined }));
              }}
              aria-invalid={formErrors.start_time ? 'true' : 'false'}
              aria-describedby={formErrors.start_time ? 'avail-start-err' : undefined}
              className="input-field font-mono-tabular w-full rounded-lg px-3 py-2 text-sm"
            />
            {formErrors.start_time && (
              <p
                id="avail-start-err"
                role="alert"
                className="text-xs font-semibold"
                style={{ color: 'var(--status-error-text)' }}
              >
                {formErrors.start_time}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="avail-end" className="block text-sm font-semibold">
              End time <span aria-hidden="true">*</span>
            </label>
            <input
              ref={endRef}
              id="avail-end"
              type="time"
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value);
                if (formErrors.end_time) setFormErrors((p) => ({ ...p, end_time: undefined }));
              }}
              aria-invalid={formErrors.end_time ? 'true' : 'false'}
              aria-describedby={formErrors.end_time ? 'avail-end-err' : undefined}
              className="input-field font-mono-tabular w-full rounded-lg px-3 py-2 text-sm"
            />
            {formErrors.end_time && (
              <p
                id="avail-end-err"
                role="alert"
                className="text-xs font-semibold"
                style={{ color: 'var(--status-error-text)' }}
              >
                {formErrors.end_time}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="avail-city" className="block text-sm font-semibold">
              City (optional)
            </label>
            <input
              id="avail-city"
              type="text"
              list="avail-city-list"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              aria-describedby="avail-city-hint"
              className="input-field w-full rounded-lg px-3 py-2 text-sm"
            />
            <datalist id="avail-city-list">
              <option value="Bengaluru" />
              <option value="Pune" />
              <option value="Jaipur" />
              <option value="Chennai" />
              <option value="Hyderabad" />
            </datalist>
            <p id="avail-city-hint" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Leave blank for any city
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <input
            id="avail-notify-checkbox"
            type="checkbox"
            checked={notifyMatching}
            onChange={(e) => setNotifyMatching(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          <label htmlFor="avail-notify-checkbox" className="text-sm font-medium">
            Notify me in-app when a matching exam request is posted in this window
          </label>
        </div>

        {submitError && (
          <div
            role="alert"
            className="rounded-lg border p-3.5 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--status-error-bg)',
              color: 'var(--status-error-text)',
              borderColor: 'var(--status-error-border)',
            }}
          >
            {submitError}
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={busyId !== null}
            className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{busyId === 'create' ? 'Saving window...' : 'Save availability window'}</span>
          </button>
        </div>
      </form>

      {/* Saved Windows List */}
      <section aria-labelledby="saved-avail-heading" className="surface-card rounded-xl p-6 space-y-4">
        <h2 id="saved-avail-heading" className="text-lg font-bold">
          Saved Availability Windows ({windows.length})
        </h2>

        {windows.length === 0 ? (
          <EmptyState
            title="No availability windows saved"
            description="Add a recurring day and time block above to highlight fitting requests and get in-app alerts."
          />
        ) : (
          <ul className="divide-y divide-slate-200 hc:divide-neutral-700 border-t border-slate-200 hc:border-neutral-700">
            {windows.map((win) => (
              <li
                key={win.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="font-bold text-base">
                      {win.day_of_week === 'Any' ? 'Any day' : win.day_of_week} ·{' '}
                      <span className="font-mono-tabular">
                        {win.start_time} – {win.end_time}
                      </span>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                    {win.city ? `City: ${win.city}` : 'Any city'} ·{' '}
                    {win.notify_matching
                      ? 'Matching-request alerts enabled'
                      : 'Alerts paused (browse highlight only)'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyId !== null}
                    aria-pressed={win.notify_matching}
                    onClick={async () => {
                      setBusyId(win.id);
                      try {
                        await onToggleNotify(win.id, !win.notify_matching);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
                  >
                    <Bell className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{win.notify_matching ? 'Notify alerts: On' : 'Notify alerts: Off'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={async () => {
                      setBusyId(win.id);
                      try {
                        await onDeleteWindow(win.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    aria-label={`Remove ${win.day_of_week} ${win.start_time} to ${win.end_time} window`}
                    className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm whitespace-nowrap"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Scribe Profile & Matching Preferences */}
      {onUpdatePreferences && (
        <form
          onSubmit={handleSavePreferences}
          aria-labelledby="profile-prefs-heading"
          className="surface-card rounded-xl p-6 space-y-5"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h2 id="profile-prefs-heading" className="text-lg font-bold">
                Scribe Profile &amp; Matching Preferences
              </h2>
            </div>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Update your city, exam languages, subject familiarity, and education level to improve
              fit ranking. Verification status and account role stay managed exclusively by
              partner coordinators.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pref-city" className="block text-sm font-semibold">
                Home city / metro area
              </label>
              <input
                id="pref-city"
                type="text"
                list="avail-city-list"
                value={prefCity}
                onChange={(e) => {
                  setPrefCity(e.target.value);
                  setPrefSavedMsg(null);
                }}
                className="input-field w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-education" className="block text-sm font-semibold">
                Education level (for exam-body eligibility checks)
              </label>
              <input
                id="pref-education"
                type="text"
                value={prefEducation}
                onChange={(e) => {
                  setPrefEducation(e.target.value);
                  setPrefSavedMsg(null);
                }}
                placeholder="e.g. Undergraduate (B.Sc)"
                className="input-field w-full rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">
              Exam languages you can read and write <span aria-hidden="true">*</span>
            </legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {Array.from(new Set([...LANGUAGE_OPTIONS, ...profile.languages])).map((lang) => (
                <label
                  key={lang}
                  className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer min-h-[36px]"
                >
                  <input
                    type="checkbox"
                    checked={prefLanguages.includes(lang)}
                    onChange={() => handleToggleLanguage(lang)}
                    className="h-4 w-4 shrink-0"
                  />
                  <span>{lang}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor="pref-subjects" className="block text-sm font-semibold">
              Familiar subjects (comma-separated)
            </label>
            <input
              id="pref-subjects"
              type="text"
              value={prefSubjectsText}
              onChange={(e) => {
                setPrefSubjectsText(e.target.value);
                setPrefSavedMsg(null);
              }}
              aria-describedby="pref-subjects-hint"
              className="input-field w-full rounded-lg px-3 py-2 text-sm"
            />
            <p id="pref-subjects-hint" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Example: Mathematics, Physics, Economics
            </p>
          </div>

          {prefError && (
            <div
              role="alert"
              className="rounded-lg border p-3.5 text-sm font-semibold"
              style={{
                backgroundColor: 'var(--status-error-bg)',
                color: 'var(--status-error-text)',
                borderColor: 'var(--status-error-border)',
              }}
            >
              {prefError}
            </div>
          )}

          {prefSavedMsg && (
            <div
              role="status"
              className="rounded-lg border p-3.5 text-sm font-semibold flex items-center gap-2"
              style={{
                backgroundColor: 'var(--status-success-bg)',
                color: 'var(--status-success-text)',
                borderColor: 'var(--status-success-border)',
              }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{prefSavedMsg}</span>
            </div>
          )}

          <div>
            <button
              type="submit"
              disabled={busyId !== null}
              className="btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm"
            >
              <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{busyId === 'prefs-save' ? 'Saving preferences...' : 'Save profile preferences'}</span>
            </button>
          </div>
        </form>
      )}

      {/* P2 #18 Free-Tier Reminder Preferences */}
      {reminderPrefs && (
        <section aria-labelledby="reminder-prefs-heading" className="surface-card rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h2 id="reminder-prefs-heading" className="text-lg font-bold">
              Reminder Preferences ($0 Free-Tier Guardrails)
            </h2>
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            In-app notifications and downloadable <code>.ics</code> calendar files are always active
            at $0 cost. Optional email reminders remain off by default until free-tier email quota
            is verified in production.
          </p>
          <div className="flex items-start gap-3 pt-1">
            <input
              id="avail-email-opt-in"
              type="checkbox"
              checked={reminderPrefs.email_opt_in}
              disabled={busyId !== null}
              onChange={async (e) => {
                setBusyId('prefs');
                try {
                  await onToggleEmailReminder(e.target.checked);
                } finally {
                  setBusyId(null);
                }
              }}
              className="mt-1 h-5 w-5 shrink-0"
            />
            <label htmlFor="avail-email-opt-in" className="text-sm font-medium">
              Opt into optional free-tier email reminders for matching requests and upcoming exams
              (no external emails are sent in demo mode)
            </label>
          </div>
        </section>
      )}
    </section>
  );
}
