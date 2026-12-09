import React, { useState, useEffect } from 'react';
import {
  X,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Keyboard,
  ShieldAlert,
  Send,
  Sparkles,
} from 'lucide-react';

interface AccessibilityStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitConcern?: (category: string, details: string) => Promise<void>;
}

export const AccessibilityStatementModal: React.FC<AccessibilityStatementModalProps> = ({
  isOpen,
  onClose,
  onSubmitConcern,
}) => {
  const [category, setCategory] = useState<'accessibility' | 'safety' | 'other'>('accessibility');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!details.trim()) {
      setErrorMsg('Please describe the accessibility issue or concern.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      if (onSubmitConcern) {
        await onSubmitConcern(category, details.trim());
      }
      setSubmitted(true);
      setDetails('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fadeIn overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accessibility-statement-title"
    >
      <div
        className="relative w-full max-w-2xl bg-surface rounded-2xl border border-subtle shadow-xl my-8 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-subtle bg-subtle/30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <Eye className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="accessibility-statement-title" className="text-lg font-bold text-main">
                Accessibility Statement & Commitments
              </h2>
              <p className="text-xs text-muted">Conformance standard: WCAG 2.2 Level AA</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-muted hover:text-main hover:bg-subtle transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-sm text-main">
          {/* Commitments block */}
          <section aria-labelledby="standards-heading" className="space-y-3">
            <h3 id="standards-heading" className="text-base font-bold text-main">
              Our Accessibility Standard
            </h3>
            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              ScribeMatch is dedicated to providing an inclusive, fully operable digital experience for students
              with print and physical disabilities, neurodivergent users, volunteer scribes, and institutional coordinators.
              Our user interface is designed to meet or exceed the Web Content Accessibility Guidelines (WCAG) 2.2 Level AA standards.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-subtle/50 border border-subtle space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-xs text-main">
                  <CheckCircle2 className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>High Contrast Ratios</span>
                </div>
                <p className="text-xs text-muted">
                  Body ink text maintains &gt; 14:1 contrast against warm canvas backgrounds; accent controls exceed 4.5:1.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-subtle/50 border border-subtle space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-xs text-main">
                  <Keyboard className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>Full Keyboard Operability</span>
                </div>
                <p className="text-xs text-muted">
                  Every control is operable via Tab, Enter, Space, and Esc with high-visibility 2px focus indicators.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-subtle/50 border border-subtle space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-xs text-main">
                  <Eye className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>Screen Reader Semantic Structure</span>
                </div>
                <p className="text-xs text-muted">
                  Proper ARIA landmarks, single h1 page hierarchy, live status announcements, and explicit labels on all inputs.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-subtle/50 border border-subtle space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-xs text-main">
                  <Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>Touch Targets & Spacing</span>
                </div>
                <p className="text-xs text-muted">
                  All interactive targets measure at least 44×44 pixels with generous spacing to prevent accidental activation.
                </p>
              </div>
            </div>
          </section>

          {/* Feedback & Reporting Section */}
          <section aria-labelledby="report-heading" className="pt-4 border-t border-subtle space-y-4">
            <div>
              <h3 id="report-heading" className="text-base font-bold text-main flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600" aria-hidden="true" />
                Report an Accessibility Barrier or Safety Concern
              </h3>
              <p className="text-xs text-muted mt-1">
                If you encounter a barrier, screen-reader incompatibility, or safety concern, please report it directly
                to our coordination team.
              </p>
            </div>

            {submitted ? (
              <div
                role="status"
                className="p-4 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 text-teal-800 dark:text-teal-200 space-y-2"
              >
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-300" aria-hidden="true" />
                  <span>Thank you for your report.</span>
                </div>
                <p className="text-xs text-muted">
                  Your feedback has been routed to our coordinators for immediate review and resolution.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="mt-2 text-xs font-semibold text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Submit another note
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                {errorMsg && (
                  <div role="alert" className="p-3 rounded-lg bg-red-50 text-red-700 text-xs">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label htmlFor="concern-category" className="block text-xs font-semibold text-main mb-1">
                    Category
                  </label>
                  <select
                    id="concern-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as 'accessibility' | 'safety' | 'other')}
                    className="w-full px-3 py-2 rounded-xl border border-subtle bg-surface text-main text-xs sm:text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[44px]"
                  >
                    <option value="accessibility">Accessibility Barrier / Assistive Tech Issue</option>
                    <option value="safety">Safety / Code of Conduct Concern</option>
                    <option value="other">General Platform Feedback</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="concern-details" className="block text-xs font-semibold text-main mb-1">
                    Description of Barrier or Concern
                  </label>
                  <textarea
                    id="concern-details"
                    rows={3}
                    required
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="Please specify the screen, assistive device, browser, or concern..."
                    className="w-full px-3 py-2 rounded-xl border border-subtle bg-surface text-main text-xs sm:text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl border border-subtle text-main text-xs font-medium hover:bg-subtle transition-colors min-h-[44px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-xl bg-accent text-accent-contrast text-xs font-medium hover:bg-accent-hover transition-colors shadow-sm disabled:opacity-60 flex items-center gap-1.5 min-h-[44px]"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{submitting ? 'Submitting...' : 'Send Concern'}</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
