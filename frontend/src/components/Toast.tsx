import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { ICON } from './icons';

type ToastKind = 'success' | 'error';

interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
}

const DISMISS_AFTER_MS = 5000;

// The toast is removed at DISMISS_AFTER_MS; it spends its last moments fading, so it does not blink out.
const FADE_OUT_MS = 300;

const ToastContext = createContext<ToastApi | null>(null);

let nextToastId = 1;

/** Holds the toasts and renders them in a corner of the screen. Wrap the app in it once. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextToastId++;
      setToasts((current) => [...current, { id, kind, message }]);
      // Never cleared: dismissing a toast that is already gone does nothing.
      setTimeout(() => dismiss(id), DISMISS_AFTER_MS);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => show('success', message),
      error: (message) => show('error', message),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6">
        {toasts.map((toast) => (
          // The outer element slides in from the edge and the inner one fades out at the end:
          // one element cannot run both animations.
          <div key={toast.id} className="pointer-events-auto w-full max-w-sm animate-toast-in">
            <div
              // An error interrupts a screen reader; a success waits for it to finish speaking.
              role={toast.kind === 'error' ? 'alert' : 'status'}
              style={{ animationDelay: `${DISMISS_AFTER_MS - FADE_OUT_MS}ms` }}
              className="flex animate-fade-out items-start gap-2.5 rounded-card border border-rule-strong bg-paper py-3 pr-2 pl-3.5 text-sm text-ink-2 shadow-pop"
            >
              {toast.kind === 'success' ? (
                <CircleCheck {...ICON} className="mt-[3px] shrink-0 text-safe" />
              ) : (
                <CircleAlert {...ICON} className="mt-[3px] shrink-0 text-human" />
              )}
              <p className="min-w-0 flex-1">
                <span className="font-semibold text-ink">
                  {toast.kind === 'success' ? 'Done. ' : 'Error. '}
                </span>
                {toast.message}
              </p>
              <button
                type="button"
                aria-label="Dismiss"
                title="Dismiss"
                onClick={() => dismiss(toast.id)}
                className="-my-1.5 inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-control text-muted transition-colors duration-150 hover:bg-sheet hover:text-ink touch:size-10"
              >
                <X {...ICON} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** `const toast = useToast(); toast.success('Booking confirmed');` */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside a ToastProvider');
  return api;
}
