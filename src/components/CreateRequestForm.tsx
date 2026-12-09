import { useRef, useState } from 'react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { validateCreateRequestInput, type RequestFormErrors } from '../logic/validation';
import type { CreateRequestInput, Profile } from '../types/schema';

interface CreateRequestFormProps {
  profile: Profile;
  onCancel: () => void;
  onSubmit: (input: CreateRequestInput) => Promise<void>;
}

const LANGUAGES = ['English', 'Hindi', 'Kannada', 'Tamil', 'Marathi', 'Telugu', 'Bengali'];
const LEVELS = ['Class 10', 'Class 12', 'Undergraduate', 'Postgraduate', 'Competitive / Other'];

function getDefaultFutureDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function CreateRequestForm({ profile, onCancel, onSubmit }: CreateRequestFormProps) {
  const [form, setForm] = useState<CreateRequestInput>({
    exam_name: '',
    subject: '',
    language: profile.languages[0] ?? 'English',
    level: profile.education_level ?? 'Class 12',
    date: getDefaultFutureDate(),
    start_time: '09:30',
    end_time: '12:30',
    venue_name: '',
    venue_city: profile.city ?? '',
    notes: '',
    eligibility_note: '',
    guardian_managed: Boolean(profile.is_minor_guardian_account),
  });

  const [errors, setErrors] = useState<RequestFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const updateField = <K extends keyof CreateRequestInput>(
    field: K,
    value: CreateRequestInput[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateCreateRequestInput(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      setTimeout(() => errorSummaryRef.current?.focus(), 0);
      return;
    }

    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (err) {
      // Form state is preserved on error (PRD Section 14)
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not save your request. Your entries are still here—please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const errorEntries = Object.entries(errors).filter(([, msg]) => Boolean(msg));

  return (
    <section aria-labelledby="create-request-heading" className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Back to My Requests</span>
        </button>
      </div>

      <div className="surface-card rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <h1 id="create-request-heading" className="text-2xl sm:text-3xl font-bold">
            Create Exam Scribe Request
          </h1>
          <p className="text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
            Share only your exam timing, venue, and reading/writing support needs. Fields marked
            with <span aria-hidden="true">*</span>
            <span className="sr-only">an asterisk</span> are required.
          </p>
        </div>

        <div
          role="note"
          className="surface-subtle rounded-lg p-4 flex items-start gap-3 text-sm"
        >
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p style={{ color: 'var(--text-secondary)' }}>
            <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              Privacy &amp; rule check:
            </strong>{' '}
            Do not enter government ID numbers, disability certificates, or medical diagnoses. You
            must confirm scribe eligibility rules directly with your exam body.
          </p>
        </div>

        {errorEntries.length > 0 && (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role="alert"
            aria-live="assertive"
            className="rounded-xl border p-4 space-y-2"
            style={{
              backgroundColor: 'var(--status-error-bg)',
              color: 'var(--status-error-text)',
              borderColor: 'var(--status-error-border)',
            }}
          >
            <h2 className="text-sm font-bold">
              Please fix {errorEntries.length}{' '}
              {errorEntries.length === 1 ? 'error' : 'errors'} before posting:
            </h2>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {errorEntries.map(([key, msg]) => (
                <li key={key}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="rounded-xl border p-4 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--status-error-bg)',
              color: 'var(--status-error-text)',
              borderColor: 'var(--status-error-border)',
            }}
          >
            {submitError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="req-exam-name" className="block text-sm font-semibold">
              Exam name <span aria-hidden="true">*</span>
            </label>
            <input
              id="req-exam-name"
              type="text"
              required
              value={form.exam_name}
              onChange={(e) => updateField('exam_name', e.target.value)}
              aria-invalid={errors.exam_name ? 'true' : 'false'}
              aria-describedby={errors.exam_name ? 'req-exam-name-hint req-exam-name-err' : 'req-exam-name-hint'}
              className="input-field w-full rounded-lg px-3.5 py-2.5 text-sm"
            />
            <p id="req-exam-name-hint" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Example: Class 12 Mathematics Board Exam or BA Economics Paper II
            </p>
            {errors.exam_name && (
              <p
                id="req-exam-name-err"
                className="text-sm font-semibold"
                style={{ color: 'var(--status-error-text)' }}
              >
                {errors.exam_name}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="req-subject" className="block text-sm font-semibold">
                Subject <span aria-hidden="true">*</span>
              </label>
              <input
                id="req-subject"
                type="text"
                required
                value={form.subject}
                onChange={(e) => updateField('subject', e.target.value)}
                aria-invalid={errors.subject ? 'true' : 'false'}
                aria-describedby={errors.subject ? 'req-subject-err' : undefined}
                className="input-field w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
              {errors.subject && (
                <p
                  id="req-subject-err"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--status-error-text)' }}
                >
                  {errors.subject}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-language" className="block text-sm font-semibold">
                Exam language <span aria-hidden="true">*</span>
              </label>
              <select
                id="req-language"
                required
                value={form.language}
                onChange={(e) => updateField('language', e.target.value)}
                aria-invalid={errors.language ? 'true' : 'false'}
                aria-describedby={errors.language ? 'req-language-err' : undefined}
                className="input-field w-full rounded-lg px-3.5 py-2.5 text-sm"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
              {errors.language && (
                <p
                  id="req-language-err"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--status-error-text)' }}
                >
                  {errors.language}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-level" className="block text-sm font-semibold">
                Education level
              </label>
              <select
                id="req-level"
                value={form.level}
                onChange={(e) => updateField('level', e.target.value)}
                className="input-field w-full rounded-lg px-3.5 py-2.5 text-sm"
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="req-date" className="block text-sm font-semibold">
                Exam date <span aria-hidden="true">*</span>
              </label>
              <input
                id="req-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => updateField('date', e.target.value)}
                aria-invalid={errors.date ? 'true' : 'false'}
                aria-describedby={errors.date ? 'req-date-err' : undefined}
                className="input-field font-mono-tabular w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
              {errors.date && (
                <p
                  id="req-date-err"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--status-error-text)' }}
                >
                  {errors.date}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-start-time" className="block text-sm font-semibold">
                Start time <span aria-hidden="true">*</span>
              </label>
              <input
                id="req-start-time"
                type="time"
                required
                value={form.start_time}
                onChange={(e) => updateField('start_time', e.target.value)}
                aria-invalid={errors.start_time ? 'true' : 'false'}
                aria-describedby={errors.start_time ? 'req-start-time-err' : undefined}
                className="input-field font-mono-tabular w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
              {errors.start_time && (
                <p
                  id="req-start-time-err"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--status-error-text)' }}
                >
                  {errors.start_time}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-end-time" className="block text-sm font-semibold">
                End time <span aria-hidden="true">*</span>
              </label>
              <input
                id="req-end-time"
                type="time"
                required
                value={form.end_time}
                onChange={(e) => updateField('end_time', e.target.value)}
                aria-invalid={errors.end_time ? 'true' : 'false'}
                aria-describedby={errors.end_time ? 'req-end-time-err' : undefined}
                className="input-field font-mono-tabular w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
              {errors.end_time && (
                <p
                  id="req-end-time-err"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--status-error-text)' }}
                >
                  {errors.end_time}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="req-venue-name" className="block text-sm font-semibold">
                Exam venue / centre name <span aria-hidden="true">*</span>
              </label>
              <input
                id="req-venue-name"
                type="text"
                required
                value={form.venue_name}
                onChange={(e) => updateField('venue_name', e.target.value)}
                aria-invalid={errors.venue_name ? 'true' : 'false'}
                aria-describedby={errors.venue_name ? 'req-venue-name-err' : undefined}
                className="input-field w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
              {errors.venue_name && (
                <p
                  id="req-venue-name-err"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--status-error-text)' }}
                >
                  {errors.venue_name}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="req-venue-city" className="block text-sm font-semibold">
                City <span aria-hidden="true">*</span>
              </label>
              <input
                id="req-venue-city"
                type="text"
                required
                value={form.venue_city}
                onChange={(e) => updateField('venue_city', e.target.value)}
                aria-invalid={errors.venue_city ? 'true' : 'false'}
                aria-describedby={errors.venue_city ? 'req-venue-city-err' : undefined}
                className="input-field w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
              {errors.venue_city && (
                <p
                  id="req-venue-city-err"
                  className="text-sm font-semibold"
                  style={{ color: 'var(--status-error-text)' }}
                >
                  {errors.venue_city}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="req-notes" className="block text-sm font-semibold">
              Support notes (optional)
            </label>
            <textarea
              id="req-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              aria-describedby="req-notes-hint"
              className="input-field w-full rounded-lg p-3 text-sm"
            />
            <p id="req-notes-hint" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              For example: &ldquo;Needs a reader as well&rdquo; or &ldquo;Clear diagram descriptions&rdquo;.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="req-eligibility" className="block text-sm font-semibold">
              Exam-body eligibility rule note (optional)
            </label>
            <input
              id="req-eligibility"
              type="text"
              value={form.eligibility_note}
              onChange={(e) => updateField('eligibility_note', e.target.value)}
              aria-describedby="req-eligibility-hint"
              className="input-field w-full rounded-lg px-3.5 py-2.5 text-sm"
            />
            <p id="req-eligibility-hint" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Volunteers will be asked to confirm this note before claiming (for example,
              qualification level rules).
            </p>
          </div>

          <div className="flex items-start gap-3 surface-subtle rounded-lg p-4">
            <input
              id="req-guardian-managed"
              type="checkbox"
              checked={form.guardian_managed}
              onChange={(e) => updateField('guardian_managed', e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0"
            />
            <label htmlFor="req-guardian-managed" className="text-sm">
              <span className="font-semibold block">
                Guardian-managed request (for a student under 18)
              </span>
              <span style={{ color: 'var(--text-secondary)' }}>
                Marks this request as coordinated by a parent or guardian, with meetings strictly at
                the exam venue.
              </span>
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="btn-secondary rounded-lg px-5 py-2.5 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary rounded-lg px-6 py-2.5 text-sm"
            >
              {submitting ? 'Posting request...' : 'Post exam request'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
