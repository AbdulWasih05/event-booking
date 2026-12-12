import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW } from '../test/fixtures';
import { useNow } from './useNow';

const ONE_MINUTE = 60_000;

describe('useNow', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts at the current time and moves forward while the page stays open', () => {
    const { result } = renderHook(() => useNow());
    expect(result.current.now).toEqual(NOW);

    act(() => {
      vi.advanceTimersByTime(ONE_MINUTE);
    });

    expect(result.current.now.getTime()).toBeGreaterThanOrEqual(NOW.getTime() + ONE_MINUTE / 2);
    expect(result.current.now.getTime()).toBeLessThanOrEqual(NOW.getTime() + ONE_MINUTE);
  });

  it('reads the clock again when asked, without waiting for the next tick', () => {
    const { result } = renderHook(() => useNow());

    // The clock moves on, but no timer has fired yet.
    vi.setSystemTime(NOW.getTime() + 5_000);
    act(() => result.current.refreshNow());

    expect(result.current.now).toEqual(new Date(NOW.getTime() + 5_000));
  });

  it('stops ticking when the page is left', () => {
    const { unmount } = renderHook(() => useNow());
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps to the time it is given, so a test decides what time it is', () => {
    const given = new Date('2030-01-01T00:00:00.000Z');
    const { result } = renderHook(() => useNow(given));

    act(() => {
      vi.advanceTimersByTime(ONE_MINUTE);
    });
    act(() => result.current.refreshNow());

    expect(result.current.now).toBe(given);
    expect(vi.getTimerCount()).toBe(0);
  });
});
