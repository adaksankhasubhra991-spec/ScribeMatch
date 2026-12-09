import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingCards({ count = 3, label = 'Loading content' }: { count?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-label={label} className="space-y-4">
      <p className="sr-only">{label}</p>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="surface-card rounded-xl p-5 animate-pulse space-y-3"
          aria-hidden="true"
        >
          <div className="h-5 w-2/5 rounded bg-slate-200 hc:bg-neutral-700" />
          <div className="h-4 w-3/4 rounded bg-slate-200 hc:bg-neutral-700" />
          <div className="flex gap-3 pt-1">
            <div className="h-9 w-28 rounded bg-slate-200 hc:bg-neutral-700" />
            <div className="h-9 w-28 rounded bg-slate-200 hc:bg-neutral-700" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border p-5 space-y-3"
      style={{
        backgroundColor: 'var(--status-error-bg)',
        color: 'var(--status-error-text)',
        borderColor: 'var(--status-error-border)',
      }}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="text-base font-bold">Could not load this view</h2>
          <p className="text-sm">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm"
        >
          <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Try again</span>
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="surface-card rounded-xl p-8 text-center space-y-3">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full surface-subtle">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mx-auto max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onAction}
            className="btn-primary inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-sm"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}
