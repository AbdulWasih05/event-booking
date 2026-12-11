import { z } from 'zod';
import { MAX_INT32 } from '../shared/schemas';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

export type Category = (typeof CATEGORIES)[number];

/** The most seats an event can hold, on create and after any add-seats. Keeps the Int column far from overflow. */
export const MAX_SEATS = 1_000_000;

const MAX_TEXT_LENGTH = 200;
const EVENT_CODE_PATTERN = /^[A-Z0-9-]{3,20}$/;

const text = z.string().trim().min(1).max(MAX_TEXT_LENGTH);
const category = z.enum(CATEGORIES);
// The timezone is required so the instant is never guessed. "In the future" needs the clock: see the service.
const instant = z.iso.datetime({ offset: true }).transform((value) => new Date(value));

export const createEventSchema = z.strictObject({
  eventCode: z
    .string()
    .toUpperCase()
    .regex(EVENT_CODE_PATTERN, '3 to 20 characters: letters, digits and dashes'),
  name: text,
  venue: text,
  category,
  startsAt: instant,
  ticketPriceInPaise: z.number().int().min(0).max(MAX_INT32),
  seatsAvailable: z.number().int().min(0).max(MAX_SEATS),
});

// BR-14: seatsAvailable is not a field here, so `strict` rejects it. Seats only grow through add-seats.
// The empty-body check looks at the raw keys first, so a body of unknown fields is reported as that alone.
export const updateEventSchema = z
  .record(z.string(), z.unknown())
  .refine((body) => Object.keys(body).length > 0, {
    message: 'At least one field to update is required',
  })
  .pipe(createEventSchema.omit({ seatsAvailable: true }).partial());

export const addSeatsSchema = z.strictObject({
  seats: z.number().int().min(1).max(MAX_SEATS),
});

// Query values arrive as strings. Digits only, so "", "1e3", "10.5" and "-1" are all refused.
const priceInPaise = z
  .string()
  .regex(/^\d+$/, 'Must be a whole number of paise, 0 or more')
  .transform(Number)
  .pipe(z.number().max(MAX_INT32));

// A date without a time means the whole UTC day: `from` starts at its first instant, `to` ends at its last.
const startOfDay = z.iso.date().transform((value) => new Date(`${value}T00:00:00.000Z`));
const endOfDay = z.iso.date().transform((value) => new Date(`${value}T23:59:59.999Z`));

export const searchEventsSchema = z
  .strictObject({
    name: text,
    venue: text,
    category,
    from: z.union([instant, startOfDay]),
    to: z.union([instant, endOfDay]),
    minPriceInPaise: priceInPaise,
    maxPriceInPaise: priceInPaise,
  })
  .partial()
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['from'],
    message: 'from must not be after to',
  })
  .refine(
    ({ minPriceInPaise: min, maxPriceInPaise: max }) =>
      min === undefined || max === undefined || min <= max,
    { path: ['minPriceInPaise'], message: 'minPriceInPaise must not be above maxPriceInPaise' },
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type EventFilters = z.infer<typeof searchEventsSchema>;
