import type { CreateEventInput, UpdateEventInput } from '../api/events';
import type { Category, Event } from '../api/types';
import { fromServerError, onlyErrors, type FieldErrors } from './formErrors';
import { MAX_SEATS, MAX_SEATS_MESSAGE } from './limits';
import { parseRupeesToPaise, RUPEES_MESSAGE } from './rupees';
import { parseWholeNumber } from './wholeNumber';

/** The event form's inputs, as typed. The price is in rupees; the start is a datetime-local value. */
export interface EventFormValues {
  eventCode: string;
  name: string;
  venue: string;
  category: Category | '';
  startsAt: string;
  price: string;
  /** Asked for on create only: afterwards seats grow through add-seats (BR-14). */
  seats: string;
}

export type EventFormErrors = FieldErrors<keyof EventFormValues>;

// The same limits as the backend's event schemas.
const EVENT_CODE_PATTERN = /^[A-Z0-9-]{3,20}$/;
const MAX_TEXT_LENGTH = 200;
const MAX_PRICE_IN_PAISE = 2_147_483_647;

export const EMPTY_EVENT_FORM: EventFormValues = {
  eventCode: '',
  name: '',
  venue: '',
  category: '',
  startsAt: '',
  price: '',
  seats: '',
};

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/** An ISO instant as the value of a datetime-local input: the wall-clock time where the viewer is. */
function toLocalInputValue(iso: string): string {
  const date = new Date(iso);
  const day = `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
  return `${day}T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

/** Paise as the rupees an admin would type: 149900 -> "1499", 149950 -> "1499.50". */
function toRupeesText(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return rest === 0 ? String(rupees) : `${rupees}.${twoDigits(rest)}`;
}

export function toEventFormValues(event: Event): EventFormValues {
  return {
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalInputValue(event.startsAt),
    price: toRupeesText(event.ticketPriceInPaise),
    seats: String(event.seatsAvailable),
  };
}

function textError(text: string, whenEmpty: string): string | undefined {
  const value = text.trim();
  if (value === '') return whenEmpty;
  if (value.length > MAX_TEXT_LENGTH) return `Use at most ${MAX_TEXT_LENGTH} characters.`;
  return undefined;
}

function eventCodeError(text: string): string | undefined {
  const code = text.trim().toUpperCase();
  if (code === '') return 'Enter an event code.';
  if (!EVENT_CODE_PATTERN.test(code)) return 'Use 3 to 20 characters: letters, digits and dashes.';
  return undefined;
}

function startsAtError(text: string, now: Date): string | undefined {
  if (text === '') return 'Choose when the event starts.';
  // A datetime-local value has no offset, so it is read as local time: the viewer's own clock.
  const startsAt = new Date(text).getTime();
  if (Number.isNaN(startsAt)) return 'Enter a valid date and time.';
  if (startsAt <= now.getTime()) return 'The start must be in the future.';
  return undefined;
}

function priceError(text: string): string | undefined {
  const paise = parseRupeesToPaise(text);
  if (paise === null) return RUPEES_MESSAGE;
  if (paise > MAX_PRICE_IN_PAISE) return 'That price is too high.';
  return undefined;
}

function seatsError(text: string): string | undefined {
  const seats = parseWholeNumber(text);
  if (seats === null) return 'Enter a whole number of seats, 0 or more.';
  if (seats > MAX_SEATS) return MAX_SEATS_MESSAGE;
  return undefined;
}

/**
 * The backend's event rules (BR-11), checked before asking it. An empty result means "valid".
 * With `initial` (editing) the seats are not checked, and an untouched start is not held to
 * "in the future": it is not sent, so it must not block a change to another field.
 */
export function validateEventForm(
  values: EventFormValues,
  now: Date,
  initial?: EventFormValues,
): EventFormErrors {
  const startsAtUntouched = initial?.startsAt === values.startsAt;
  return onlyErrors({
    eventCode: eventCodeError(values.eventCode),
    name: textError(values.name, 'Enter the event name.'),
    venue: textError(values.venue, 'Enter the venue.'),
    category: values.category === '' ? 'Choose a category.' : undefined,
    startsAt: startsAtUntouched ? undefined : startsAtError(values.startsAt, now),
    price: priceError(values.price),
    seats: initial ? undefined : seatsError(values.seats),
  });
}

/** A valid form as the body of POST /events. */
export function toCreateEventInput(values: EventFormValues): CreateEventInput {
  return {
    eventCode: values.eventCode.trim().toUpperCase(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category as Category,
    startsAt: new Date(values.startsAt).toISOString(),
    ticketPriceInPaise: parseRupeesToPaise(values.price) ?? 0,
    seatsAvailable: Number(values.seats.trim()),
  };
}

/**
 * The fields of a valid form that differ from `initial`, as the body of PUT /events/:id.
 * Never includes seatsAvailable (BR-14). Empty when nothing was changed.
 */
export function toEventChanges(
  values: EventFormValues,
  initial: EventFormValues,
): UpdateEventInput {
  const next = toCreateEventInput(values);
  const before = toCreateEventInput(initial);
  const changes: UpdateEventInput = {};

  if (next.eventCode !== before.eventCode) changes.eventCode = next.eventCode;
  if (next.name !== before.name) changes.name = next.name;
  if (next.venue !== before.venue) changes.venue = next.venue;
  if (next.category !== before.category) changes.category = next.category;
  // Compared as typed: the input holds minutes only, so an event's seconds must not look like a change.
  if (values.startsAt !== initial.startsAt) changes.startsAt = next.startsAt;
  if (next.ticketPriceInPaise !== before.ticketPriceInPaise) {
    changes.ticketPriceInPaise = next.ticketPriceInPaise;
  }
  return changes;
}

// The server names the price and seats differently from the form.
const SERVER_FIELDS: Record<string, keyof EventFormValues> = {
  eventCode: 'eventCode',
  name: 'name',
  venue: 'venue',
  category: 'category',
  startsAt: 'startsAt',
  ticketPriceInPaise: 'price',
  seatsAvailable: 'seats',
};

/**
 * Sorts a refused save into errors for the form's own fields and, when none of them is to blame,
 * one message for the whole form.
 */
export function fromEventServerError(error: unknown): {
  fieldErrors: EventFormErrors;
  formError?: string;
} {
  return fromServerError(error, SERVER_FIELDS, { EVENT_CODE_TAKEN: 'eventCode' });
}
