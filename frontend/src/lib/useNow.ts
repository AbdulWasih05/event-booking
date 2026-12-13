import { useCallback, useEffect, useState } from 'react';

const TICK_MS = 30_000;

interface Now {
  now: Date;
  /** Reads the clock again at once, for when the server has just said the page is behind. */
  refreshNow: () => void;
}

/**
 * The time a page uses for "has this event started?".
 * It moves forward every 30 seconds while the page is open, so an event that starts in the meantime
 * stops being offered for booking or cancelling. The server still enforces the real rule.
 * Tests pass their own `now`, which is then used as it is and never changes.
 */
export function useNow(override?: Date): Now {
  const [current, setCurrent] = useState(() => new Date());
  const refreshNow = useCallback(() => setCurrent(new Date()), []);
  const isOverridden = override !== undefined;

  useEffect(() => {
    if (isOverridden) return;
    const timer = setInterval(refreshNow, TICK_MS);
    return () => clearInterval(timer);
  }, [isOverridden, refreshNow]);

  return { now: override ?? current, refreshNow };
}
