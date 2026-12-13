import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface DialogProps {
  open: boolean;
  /** The dialog's heading, which is also its accessible name. */
  title: string;
  /** Called on Escape and on a click outside the panel. The caller decides whether to close. */
  onClose: () => void;
  children: ReactNode;
  /** The action buttons, laid out along the bottom. */
  footer?: ReactNode;
  /** `wide` gives a form room for two columns of fields. */
  size?: 'narrow' | 'wide';
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A modal dialog. Built from plain elements rather than <dialog>, whose showModal() jsdom does not
 * fully implement, so what the tests exercise is what the browser runs.
 * While open it holds the keyboard focus, and it hands focus back to the opener when it closes.
 */
export function Dialog({ open, title, onClose, children, footer, size = 'narrow' }: DialogProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement;
    // A form starts at its first field. A confirmation starts on the panel itself, not on a button,
    // so a stray Enter cannot trigger the action.
    const firstField = panelRef.current?.querySelector<HTMLElement>('input, select, textarea');
    (firstField ?? panelRef.current)?.focus();
    if (firstField instanceof HTMLInputElement) firstField.select();

    const pageOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = pageOverflow;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [open]);

  // Listened for on the document, not the panel: when the focused control is removed (a footer button
  // swapped for another) the focus drops to the page, and the keys must still belong to the dialog.
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      const panel = panelRef.current;
      if (!panel) return;
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      const isOutside = !panel.contains(current);

      // Wrap around at both ends, so Tab never reaches the page behind.
      if (!first || !last) {
        event.preventDefault();
      } else if (event.shiftKey && (current === first || current === panel || isOutside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || isOutside)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleBackdropMouseDown(event: MouseEvent) {
    if (event.target === event.currentTarget) onClose();
  }

  return createPortal(
    // Entry only: the backdrop fades in and the panel rises a few pixels. Closing is instant, so
    // handing the focus back to the opener never waits on an animation.
    <div
      className="fixed inset-0 z-40 flex animate-fade-in items-end justify-center bg-scrim p-4 sm:items-center"
      onMouseDown={handleBackdropMouseDown}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`max-h-full w-full animate-rise-in overflow-y-auto rounded-card border border-rule-strong bg-paper shadow-pop ${
          size === 'wide' ? 'max-w-xl' : 'max-w-md'
        }`}
      >
        <div className="p-5 sm:p-6">
          <h2
            id={titleId}
            className="text-lg leading-snug font-semibold tracking-tight break-words"
          >
            {title}
          </h2>
          <div className="mt-3 text-sm text-ink-2">{children}</div>
        </div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 rounded-b-card border-t border-rule bg-sheet px-5 py-3 sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
