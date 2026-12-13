import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  /** For example a link back to the events. */
  action?: ReactNode;
}

/** Shown where a list would be when there is nothing in it. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-card border border-dashed border-rule-strong px-6 py-12 text-center">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      {description && <p className="mx-auto mt-1 max-w-prose text-sm text-muted">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
