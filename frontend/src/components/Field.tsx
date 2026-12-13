import { useId, type InputHTMLAttributes } from 'react';
import { controlClasses, ERROR_CLASSES, HINT_CLASSES, LABEL_CLASSES } from './fieldStyles';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Help shown under the input while it has no error. */
  hint?: string;
  /** Shown under the input in place of the hint, and marks the input invalid. */
  error?: string;
}

/** A labelled text input with its hint or error, wired up for screen readers. */
export function Field({ label, hint, error, className = '', ...inputProps }: FieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL_CLASSES}>
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={controlClasses(Boolean(error))}
        {...inputProps}
      />
      {message && (
        <p id={messageId} className={error ? ERROR_CLASSES : HINT_CLASSES}>
          {message}
        </p>
      )}
    </div>
  );
}
