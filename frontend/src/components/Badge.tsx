import type { ReactNode } from 'react';
import type { Category } from '../api/types';

type Tone = 'neutral' | 'success' | Category;

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'border-rule-strong bg-sheet text-muted',
  success: 'border-safe/25 bg-safe-soft text-safe',
  concert: 'border-concert/25 bg-concert-soft text-concert',
  conference: 'border-conference/25 bg-conference-soft text-conference',
  sports: 'border-sports/25 bg-sports-soft text-sports',
  theatre: 'border-theatre/25 bg-theatre-soft text-theatre',
};

/**
 * A pill for a status or a category. The words (and usually an icon) carry the meaning; the colour
 * only supports it.
 */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
