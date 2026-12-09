import { useEffect, useRef, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ label = 'Install app' }: { label?: string }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!showIOSGuide) return;
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowIOSGuide(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4"
          >
            <div className="surface-card w-full max-w-sm rounded-xl p-6 space-y-4 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h2 id="ios-install-title" className="text-lg font-bold">
                  Install ScribeMatch on iPhone / iPad
                </h2>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="btn-secondary flex h-11 w-11 items-center justify-center rounded-lg"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <ol
                className="list-decimal pl-5 space-y-2 text-sm"
                style={{ color: 'var(--text-secondary)' }}
              >
                <li>
                  Tap the <strong>Share</strong> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="btn-primary w-full rounded-lg px-4 py-2.5 text-sm"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold shadow-lg"
      style={{
        backgroundColor: 'var(--status-warn-bg)',
        color: 'var(--status-warn-text)',
        borderColor: 'var(--status-warn-border)',
      }}
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Offline mode — viewing cached demo data</span>
    </div>
  );
}
