import { describe, expect, it } from 'vitest';
import { formatDate, formatDateParts, formatDateTime, formatInr, formatTime } from './format';

describe('formatInr', () => {
  it('shows whole rupees without decimals', () => {
    expect(formatInr(149900)).toBe('₹1,499');
  });

  it('shows paise with two decimals when the amount is not a whole rupee', () => {
    expect(formatInr(149950)).toBe('₹1,499.50');
  });

  it('groups large amounts the Indian way (lakhs)', () => {
    expect(formatInr(15000000)).toBe('₹1,50,000');
  });

  it('shows zero as ₹0', () => {
    expect(formatInr(0)).toBe('₹0');
  });

  it('shows amounts under one rupee', () => {
    expect(formatInr(5)).toBe('₹0.05');
  });
});

// The viewer's timezone decides the day and the hour, so these compare the formatters with each other
// and with the clock of the machine running the test, not with fixed text.
describe('formatDate and formatTime', () => {
  const iso = '2027-01-16T14:00:00.000Z';

  it('are the two halves of formatDateTime', () => {
    expect(`${formatDate(iso)}, ${formatTime(iso)}`).toBe(formatDateTime(iso));
  });

  it('formatDate names the day, month and year, without the time', () => {
    const local = new Date(iso);

    expect(formatDate(iso)).toContain(String(local.getDate()));
    expect(formatDate(iso)).toContain(String(local.getFullYear()));
    expect(formatDate(iso)).not.toMatch(/\d:\d\d/);
  });

  it('formatTime gives the minutes of the hour, without the date', () => {
    const minutes = String(new Date(iso).getMinutes()).padStart(2, '0');

    expect(formatTime(iso)).toMatch(new RegExp(`^\\d{1,2}:${minutes}`));
    expect(formatTime(iso)).not.toContain('2027');
  });
});

describe('formatDateParts', () => {
  const iso = '2027-01-16T14:00:00.000Z';

  it("gives the pieces of formatDate one by one, in the viewer's timezone", () => {
    const { weekday, day, month, year } = formatDateParts(iso);

    expect(`${weekday}, ${day} ${month}, ${year}`).toBe(formatDate(iso));
    expect(day).toBe(String(new Date(iso).getDate()));
  });
});
