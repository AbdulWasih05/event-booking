import type { User } from '@prisma/client';
import request from 'supertest';
import { buildTestApp, HOUR_IN_MS, testClock } from './helpers/app';
import { expectError } from './helpers/assertions';
import { createUser } from './helpers/auth';
import { myBookingsAs } from './helpers/bookings';
import { prisma, resetDb } from './helpers/db';
import { createBooking, createEvent, daysFromNow } from './helpers/events';

let user: User;

function idsOf(bookings: { id: string }[]): string[] {
  return bookings.map((booking) => booking.id);
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  user = await createUser();
});

afterAll(() => prisma.$disconnect());

describe('GET /api/bookings/me', () => {
  it('returns the booking with a summary of its event', async () => {
    const event = await createEvent({ category: 'theatre', venue: 'Prithvi Theatre' });
    const booking = await createBooking({ user, event, tickets: 2 });

    const response = await myBookingsAs(user);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      {
        id: booking.id,
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        totalPriceInPaise: 100_000,
        bookedAt: booking.bookedAt.toISOString(),
        status: 'confirmed',
        cancelledAt: null,
        event: {
          id: event.id,
          eventCode: event.eventCode,
          name: event.name,
          venue: 'Prithvi Theatre',
          category: 'theatre',
          startsAt: event.startsAt.toISOString(),
        },
      },
    ]);
  });

  it("returns only the caller's bookings, never another user's", async () => {
    const other = await createUser();
    const event = await createEvent();
    const mine = await createBooking({ user, event });
    const theirs = await createBooking({ user: other, event });

    expect(idsOf((await myBookingsAs(user)).body)).toEqual([mine.id]);
    expect(idsOf((await myBookingsAs(other)).body)).toEqual([theirs.id]);
  });

  it('lists the newest booking first, confirmed and cancelled alike', async () => {
    const event = await createEvent();
    const oldest = await createBooking({ user, event });
    testClock.advanceBy(HOUR_IN_MS);
    const cancelled = await createBooking({ user, event, status: 'cancelled' });
    testClock.advanceBy(HOUR_IN_MS);
    const newest = await createBooking({ user, event });

    const response = await myBookingsAs(user);

    expect(idsOf(response.body)).toEqual([newest.id, cancelled.id, oldest.id]);
    expect(response.body[1]).toMatchObject({
      status: 'cancelled',
      cancelledAt: cancelled.cancelledAt?.toISOString(),
    });
  });

  it('still lists a booking whose event has already taken place', async () => {
    const event = await createEvent({ startsAt: daysFromNow(1) });
    const booking = await createBooking({ user, event });
    testClock.set(daysFromNow(2));

    const response = await myBookingsAs(user);

    expect(idsOf(response.body)).toEqual([booking.id]);
  });

  it('returns an empty array when the caller has no bookings', async () => {
    const response = await myBookingsAs(user);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('rejects a request without a token with 401 UNAUTHORIZED', async () => {
    const response = await request(buildTestApp()).get('/api/bookings/me');

    expectError(response, 401, 'UNAUTHORIZED');
  });
});
