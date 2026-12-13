import { TriangleAlert } from 'lucide-react';
import { Button } from './Button';
import { ICON } from './icons';

interface ErrorStateProps {
  title?: string;
  /** What went wrong, already in user-facing words (see `toUserMessage`). */
  message: string;
  onRetry?: () => void;
}

/** Shown where a page's content would be when loading it failed. */
export function ErrorState({ title = 'Something went wrong', message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-card border border-human/30 bg-human-soft px-6 py-10 text-center"
    >
      <h2 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight">
        <TriangleAlert {...ICON} className="shrink-0 text-human" />
        {title}
      </h2>
      <p className="mx-auto mt-1 max-w-prose text-sm text-ink-2">{message}</p>
      {onRetry && (
        <div className="mt-5 flex justify-center">
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
