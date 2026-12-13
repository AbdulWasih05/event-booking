import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { ICON } from './icons';

interface FormAlertProps {
  children: ReactNode;
  /** Placement in the surrounding layout, such as a margin or a grid span. */
  className?: string;
}

/** A problem with a whole form or dialog, shown in place and announced to screen readers. */
export function FormAlert({ children, className = '' }: FormAlertProps) {
  return (
    <p
      role="alert"
      className={`flex animate-fade-in items-start gap-2 rounded-control border border-human/30 bg-human-soft px-3 py-2 text-sm text-ink ${className}`}
    >
      <CircleAlert {...ICON} className="mt-[3px] shrink-0 text-human" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
