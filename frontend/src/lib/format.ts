const WHOLE_RUPEES = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const RUPEES_AND_PAISE = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

const DATE_PARTS = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } as const;
const TIME_PARTS = { hour: 'numeric', minute: '2-digit' } as const;

const DATE = new Intl.DateTimeFormat('en-IN', DATE_PARTS);
const TIME = new Intl.DateTimeFormat('en-IN', TIME_PARTS);
const DATE_TIME = new Intl.DateTimeFormat('en-IN', { ...DATE_PARTS, ...TIME_PARTS });

/**
 * Integer paise as rupees: 149900 -> "₹1,499", 149950 -> "₹1,499.50".
 * The division is for display only: amounts are never calculated in rupees.
 */
export function formatInr(paise: number): string {
  const formatter = paise % 100 === 0 ? WHOLE_RUPEES : RUPEES_AND_PAISE;
  return formatter.format(paise / 100);
}

/** An ISO instant from the API in the viewer's own timezone: "Sat, 16 Jan, 2027, 7:30 pm". */
export function formatDateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso));
}

/** Only the day of `formatDateTime`: "Sat, 16 Jan, 2027". */
export function formatDate(iso: string): string {
  return DATE.format(new Date(iso));
}

/** Only the time of day of `formatDateTime`: "7:30 pm". */
export function formatTime(iso: string): string {
  return TIME.format(new Date(iso));
}

/** The pieces of `formatDate`, for layouts that set them apart: { weekday: "Sat", day: "16", month: "Jan", year: "2027" }. */
export function formatDateParts(iso: string) {
  const parts = DATE.formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? '';
  return { weekday: part('weekday'), day: part('day'), month: part('month'), year: part('year') };
}
