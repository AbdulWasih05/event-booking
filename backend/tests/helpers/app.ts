import type { Express } from 'express';
import { createApp } from '../../src/app';
import type { Clock } from '../../src/shared/clock';
import { prisma } from './db';

export const TEST_JWT_SECRET = 'test-only-jwt-secret-not-used-anywhere-else';

/** The moment every test starts at, unless it moves the clock itself. */
export const TEST_NOW = new Date('2027-01-15T10:00:00.000Z');

export const HOUR_IN_MS = 60 * 60 * 1000;

interface TestClock extends Clock {
  set(now: Date): void;
  advanceBy(milliseconds: number): void;
  reset(): void;
}

function createTestClock(): TestClock {
  let current = TEST_NOW;
  return {
    now: () => current,
    set: (now) => {
      current = now;
    },
    advanceBy: (milliseconds) => {
      current = new Date(current.getTime() + milliseconds);
    },
    reset: () => {
      current = TEST_NOW;
    },
  };
}

/** One fixed clock shared by the app under test and the helpers. A test that moves it must reset it. */
export const testClock = createTestClock();

/** The real app, wired to the test DB, the fixed clock and the test JWT secret. */
export function buildTestApp(): Express {
  return createApp({ prisma, clock: testClock, jwtSecret: TEST_JWT_SECRET });
}
