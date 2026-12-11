import type { Booking, Event, Prisma, User } from '@prisma/client';
import request, { type Response } from 'supertest';
import { buildTestApp, HOUR_IN_MS, testClock } from './app';
import { bearer } from './auth';
import { prisma } from './db';

export const DAY_IN_MS = 24 * HOUR_IN_MS;

/** A well-formed id that no row has: the API must answer 404 for it, not 400. */
export const UNKNOWN_ID = '3f2b8c1e-5d4a-4e6b-9c7d-1a2b3c4d5e6f';

/** A moment `days` after the test clock's current time. */
export function daysFromNow(days: number): Date {
  return new Date(testClock.now().getTime() + days * DAY_IN_MS);
}

let eventCount = 0;

/** Inserts an event straight into the DB. By default it starts tomorrow, costs Rs 500 and has 100 seats. */
export function createEvent(
  overrides: Partial<Prisma.EventUncheckedCreateInput> = {},
): Promise<Event> {
  eventCount += 1;

  return prisma.event.create({
    data: {
      eventCode: `EVT-${eventCount}`,
      name: `Test Event ${eventCount}`,
      venue: 'Town Hall',
      category: 'concert',
      startsAt: daysFromNow(1),
      ticketPriceInPaise: 50_000,
      seatsAvailable: 100,
      createdAt: testClock.now(),
      updatedAt: testClock.now(),
      ...overrides,
    },
  });
}

interface BookingOptions {
  user: Pick<User, 'id'>;
  event: Pick<Event, 'id' | 'ticketPriceInPaise'>;
  tickets?: number;
  status?: 'confirmed' | 'cancelled';
}

/** Inserts a booking straight into the DB. It does not touch the event's seatsAvailable. */
export function createBooking({
  user,
  event,
  tickets = 1,
  status = 'confirmed',
}: BookingOptions): Promise<Booking> {
  return prisma.booking.create({
    data: {
      userId: user.id,
      eventId: event.id,
      tickets,
      totalPriceInPaise: event.ticketPriceInPaise * tickets,
      bookedAt: testClock.now(),
      status,
      cancelledAt: status === 'cancelled' ? testClock.now() : null,
    },
  });
}

/** A request body that `POST /api/events` accepts. */
export function validEventBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    eventCode: 'CONC-2027-01',
    name: 'Monsoon Ragas',
    venue: 'Shanmukhananda Hall, Mumbai',
    category: 'concert',
    startsAt: daysFromNow(30).toISOString(),
    ticketPriceInPaise: 149_900,
    seatsAvailable: 250,
    ...overrides,
  };
}

/** `POST /api/events` as the given caller. */
export function createEventAs(caller: Pick<User, 'id' | 'role'>, body: unknown): Promise<Response> {
  return request(buildTestApp())
    .post('/api/events')
    .set('Authorization', bearer(caller))
    .send(body as object);
}

/** The event as the API returns it: the same fields, with dates as ISO strings. */
export function asJson(event: Event): Record<string, unknown> {
  return JSON.parse(JSON.stringify(event)) as Record<string, unknown>;
}
