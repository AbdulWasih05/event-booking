import { describe, expect, it } from 'vitest';
import { parseWholeNumber } from './wholeNumber';

describe('parseWholeNumber', () => {
  it.each([
    ['0', 0],
    ['7', 7],
    [' 12 ', 12],
    ['007', 7],
    ['1000000', 1_000_000],
  ])('reads "%s" as %i', (text, expected) => {
    expect(parseWholeNumber(text)).toBe(expected);
  });

  it.each(['', '   ', '1.5', '-1', '+1', '1e3', 'two', '1 2', '1,000'])('refuses "%s"', (text) => {
    expect(parseWholeNumber(text)).toBeNull();
  });
});
