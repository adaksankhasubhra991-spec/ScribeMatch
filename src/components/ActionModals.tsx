import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { validateWithdrawReason } from '../logic/claims';
import type { ProblemReport } from '../types/schema';

interface ReasonModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  fieldLabel: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

export function ReasonModal({
  open,
  title,
  description,
  confirmLabel,
  fieldLabel,
  onClose,
  onConfirm,
}: ReasonModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
      setSubmitting(false);
      setTimeout(() => textareaRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateWithdrawReason(reason);
    if (validationError) {
      setError(validationError);
      textareaRef.current?.focus();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(reason);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reason-modal-title"
        aria-describedby="reason-modal-desc"
        className="surface-card w-full max-w-lg rounded-xl p-6 shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="reason-modal-title" className="text-lg font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
            className="btn-secondary flex h-11 w-11 items-center justify-center rounded-lg"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p id="reason-modal-desc" className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {description}
        </p>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reason-input" className="block text-sm font-semibold">
              {fieldLabel} <span aria-hidden="true">*</span>
            </label>
            <textarea
              ref={textareaRef}
              id="reason-input"
              rows={3}
              required
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'reason-input-hint reason-input-error' : 'reason-input-hint'}
              className="input-field w-full rounded-lg p-3 text-sm"
            />
            <p id="reason-input-hint" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Required (at least 8 characters). Do not include medical or personal ID details.
            </p>
            {error && (
              <p
                id="reason-input-error"
                role="alert"
                className="text-sm font-semibold"
                style={{ color: 'var(--status-error-text)' }}
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary rounded-lg px-4 py-2.5 text-sm"
            >
              Keep slot
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary rounded-lg px-5 py-2.5 text-sm"
            >
              {submitting ? 'Submitting...' : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ReportModalProps {
  open: boolean;
  examName: string;
  onClose: () => void;
  onSubmit: (category: ProblemReport['category'], details: string) => Promise<void>;
}

export function ReportProblemModal({ open, examName, onClose, onSubmit }: ReportModalProps) {
  const [category, setCategory] = useState<ProblemReport['category']>('safety');
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (open) {
      setCategory('safety');
      setDetails('');
      setError(null);
      setSubmitting(false);
      setTimeout(() => selectRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (details.trim().length < 10) {
      setError('Please enter at least 10 characters explaining the problem.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(category, details);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        aria-describedby="report-modal-desc"
        className="surface-card w-full max-w-lg rounded-xl p-6 shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="report-modal-title" className="text-lg font-bold">
            Report a problem
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close report dialog"
            className="btn-secondary flex h-11 w-11 items-center justify-center rounded-lg"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p id="report-modal-desc" className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Report a safety concern, scheduling risk, or rule issue regarding{' '}
          <span className="font-semibold">{examName}</span>. Reports are stored for review.
        </p>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="report-category" className="block text-sm font-semibold">
              Problem category
            </label>
            <select
              ref={selectRef}
              id="report-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ProblemReport['category'])}
              className="input-field w-full rounded-lg px-3 py-2 text-sm"
            >
              <option value="safety">Safety or venue concern</option>
              <option value="no_show_risk">Unresponsive or no-show risk</option>
              <option value="eligibility">Exam body eligibility concern</option>
              <option value="other">Other coordination issue</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="report-details" className="block text-sm font-semibold">
              What happened? <span aria-hidden="true">*</span>
            </label>
            <textarea
              id="report-details"
              rows={3}
              required
              value={details}
              onChange={(e) => {
                setDetails(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'report-details-hint report-details-error' : 'report-details-hint'}
              className="input-field w-full rounded-lg p-3 text-sm"
            />
            <p id="report-details-hint" className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Describe the issue without entering government ID numbers or medical records.
            </p>
            {error && (
              <p
                id="report-details-error"
                role="alert"
                className="text-sm font-semibold"
                style={{ color: 'var(--status-error-text)' }}
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary rounded-lg px-4 py-2.5 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary rounded-lg px-5 py-2.5 text-sm"
            >
              {submitting ? 'Submitting...' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteAccountModalProps {
  open: boolean;
  accountName: string;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
}

export function DeleteAccountModal({
  open,
  accountName,
  onClose,
  onConfirmDelete,
}: DeleteAccountModalProps) {
  const [confirmWord, setConfirmWord] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setConfirmWord('');
      setError(null);
      setSubmitting(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmWord.trim().toUpperCase() !== 'DELETE') {
      setError('Type DELETE to permanently remove this demo account and its data.');
      inputRef.current?.focus();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onConfirmDelete();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-acct-title"
        aria-describedby="delete-acct-desc"
        className="surface-card w-full max-w-lg rounded-xl p-6 shadow-xl space-y-4"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="delete-acct-title" className="text-lg font-bold">
            Delete account &amp; data
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close delete account dialog"
            className="btn-secondary flex h-11 w-11 items-center justify-center rounded-lg"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p id="delete-acct-desc" className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          This permanently removes <strong>{accountName}</strong>, stored contact details,
          availability windows, reminder preferences, and active requests or claims from the session
          (you can restore demo accounts anytime via Reset demo).
        </p>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="delete-confirm-input" className="block text-sm font-semibold">
              Type DELETE to confirm <span aria-hidden="true">*</span>
            </label>
            <input
              ref={inputRef}
              id="delete-confirm-input"
              type="text"
              value={confirmWord}
              onChange={(e) => {
                setConfirmWord(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={error ? 'true' : 'false'}
              aria-describedby={error ? 'delete-confirm-error' : undefined}
              className="input-field w-full rounded-lg px-3 py-2 text-sm"
            />
            {error && (
              <p
                id="delete-confirm-error"
                role="alert"
                className="text-sm font-semibold"
                style={{ color: 'var(--status-error-text)' }}
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="btn-secondary rounded-lg px-4 py-2.5 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary rounded-lg px-5 py-2.5 text-sm"
            >
              {submitting ? 'Deleting...' : 'Delete account & data'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

