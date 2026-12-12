import { describe, expect, it } from 'vitest';
import { hasEventStarted } from './eventTime';

const now = new Date('2026-12-12T10:00:00.000Z');

describe('hasEventStarted', () => {
  it('is false for an event that starts after now', () => {
    expect(hasEventStarted('2026-12-12T10:00:00.001Z', now)).toBe(false);
  });

  it('[BR-4] is true at the exact start time, as the server refuses startsAt <= now', () => {
    expect(hasEventStarted('2026-12-12T10:00:00.000Z', now)).toBe(true);
  });

  it('is true for an event that started earlier', () => {
    expect(hasEventStarted('2026-12-09T10:00:00.000Z', now)).toBe(true);
  });

  it('compares instants, not text: an offset time is read as the same moment', () => {
    expect(hasEventStarted('2026-12-12T15:30:00.000+05:30', now)).toBe(true);
    expect(hasEventStarted('2026-12-12T15:31:00.000+05:30', now)).toBe(false);
  });
});
