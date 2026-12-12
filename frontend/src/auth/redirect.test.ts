import { describe, expect, it } from 'vitest';
import { intendedPath } from './redirect';

describe('intendedPath', () => {
  it('returns the remembered page, with its query', () => {
    expect(intendedPath({ from: '/bookings?status=confirmed' })).toBe('/bookings?status=confirmed');
  });

  it.each([
    ['no state', null],
    ['undefined state', undefined],
    ['state without a page', {}],
    ['a page that is not text', { from: 42 }],
    ['a page that is an object', { from: { pathname: '/admin' } }],
    ['state that is not an object', 'bookings'],
  ])('falls back to the events page for %s', (_case, state) => {
    expect(intendedPath(state)).toBe('/');
  });

  it.each(['//evil.example', '/\\evil.example', 'https://evil.example/', 'bookings', ''])(
    'accepts only a path inside the app, not "%s"',
    (from) => {
      expect(intendedPath({ from })).toBe('/');
    },
  );
});
