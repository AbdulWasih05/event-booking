import { ChevronDown } from 'lucide-react';
import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { controlClasses, ERROR_CLASSES, LABEL_CLASSES } from './fieldStyles';
import { ICON } from './icons';

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  /** Shown under the select, and marks it invalid. */
  error?: string;
  /** The `<option>` elements. */
  children: ReactNode;
}

/** A labelled native select with its error, styled and wired up like `Field`. */
export function SelectField({
  label,
  error,
  className = '',
  children,
  ...selectProps
}: SelectFieldProps) {
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <div className={className}>
      <label htmlFor={id} className={LABEL_CLASSES}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? messageId : undefined}
          // The browser's own arrow is replaced by the chevron below, which follows the theme.
          className={`${controlClasses(Boolean(error))} cursor-pointer appearance-none pr-8`}
          {...selectProps}
        >
          {children}
        </select>
        <ChevronDown
          {...ICON}
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted"
        />
      </div>
      {error && (
        <p id={messageId} className={ERROR_CLASSES}>
          {error}
        </p>
      )}
    </div>
  );
}
