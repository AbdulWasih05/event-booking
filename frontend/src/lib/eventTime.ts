/**
 * Whether an event has started, by the server's rule (BR-4, BR-7): started means `startsAt <= now`.
 * `now` is a parameter so callers and tests decide what time it is.
 */
export function hasEventStarted(startsAt: string, now: Date): boolean {
  return new Date(startsAt).getTime() <= now.getTime();
}
