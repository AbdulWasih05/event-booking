/**
 * Reads a count typed into a form (tickets, seats) as a whole number, 0 or more: " 12 " -> 12.
 * Null for anything else: empty, "1.5", "-1", "two".
 */
export function parseWholeNumber(text: string): number | null {
  const value = text.trim();
  return /^\d+$/.test(value) ? Number(value) : null;
}
