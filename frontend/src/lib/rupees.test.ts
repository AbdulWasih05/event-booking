import { describe, expect, it } from 'vitest';
import { parseRupeesToPaise } from './rupees';

describe('parseRupeesToPaise', () => {
  it.each([
    ['1499', 149900],
    ['0', 0],
    ['1499.5', 149950],
    ['499.50', 49950],
    ['0.07', 7],
    // In floating point 19.99 * 100 is 1998.9999999999998 and 1.15 * 100 is 114.99999999999999.
    ['19.99', 1999],
    ['1.15', 115],
    ['  250 ', 25000],
  ])('reads "%s" rupees as %i paise', (text, paise) => {
    expect(parseRupeesToPaise(text)).toBe(paise);
  });

  it.each(['', '   ', 'abc', '-5', '1.999', '1e3', '.5', '5.', '1,499', '12 50'])(
    'refuses "%s"',
    (text) => {
      expect(parseRupeesToPaise(text)).toBeNull();
    },
  );
});
