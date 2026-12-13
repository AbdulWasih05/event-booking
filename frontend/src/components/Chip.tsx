import type { ReactNode } from 'react';

type Tone = 'neutral' | 'warning' | 'failing';

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'border-rule-strong bg-sheet text-ink-2 [&>svg]:text-subtle',
  warning: 'border-warn/30 bg-warn-soft text-warn',
  failing: 'border-human/30 bg-human-soft text-human',
};

/** A fact about an item (seats left, tickets, amount paid). Numbers are tabular, so they do not jitter. */
export function Chip({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 rounded-control border px-2 text-[12.5px] leading-none whitespace-nowrap tabular-nums transition-colors duration-150 [&>svg]:shrink-0 ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
