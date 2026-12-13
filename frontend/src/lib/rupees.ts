/** What to say when `parseRupeesToPaise` cannot read what was typed. */
export const RUPEES_MESSAGE = 'Enter an amount in rupees, like 499 or 499.50.';

// Digits, then optionally a point and one or two more digits: "499", "499.5", "499.50".
const RUPEES_PATTERN = /^(\d+)(?:\.(\d{1,2}))?$/;

/**
 * Reads an amount typed in rupees as integer paise: "499.50" -> 49950. Null when it is not an amount.
 * The rupee and paise digits are read separately, so no fraction is ever multiplied
 * (in floating point 19.99 * 100 is 1998.9999999999998).
 */
export function parseRupeesToPaise(text: string): number | null {
  const match = RUPEES_PATTERN.exec(text.trim());
  if (!match) return null;

  const [, rupees = '', paise = ''] = match;
  return Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
}
