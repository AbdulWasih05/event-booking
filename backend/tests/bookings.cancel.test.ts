import type { Booking, Event, User } from '@prisma/client';
import request from 'supertest';
import { buildTestApp, HOUR_IN_MS, TEST_NOW, testClock } from './helpers/app';
import { expectError, expectValidationError } from './helpers/assertions';
import { createAdmin, createUser } from './helpers/auth';
import {
  bookAs,
  cancelAs,
  expectBookingNotFound,
  seatsOf,
  storedBooking,
} from './helpers/bookings';
import { prisma, resetDb } from './helpers/db';
import { createBooking, createEvent, UNKNOWN_ID } from './helpers/events';

let owner: User;
let event: Event;
let booking: Booking;

/** The booking is still confirmed and its 2 tickets are still off the event's 38 seats. */
async function expectNotCancelled(): Promise<void> {
  expect(await storedBooking(booking.id)).toEqual(booking);
  expect(await seatsOf(event.id)).toBe(38);
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  owner = await createUser();
  // 40 seats of which the owner holds 2.
  event = await createEvent({ seatsAvailable: 38 });
  booking = await createBooking({ user: owner, event, tickets: 2 });
});

afterAll(() => prisma.$disconnect());

describe('POST /api/bookings/:id/cancel', () => {
  it('[BR-8] marks the booking cancelled at the current time and returns its tickets to the event', async () => {
    testClock.advanceBy(HOUR_IN_MS);
    const cancelledAt = new Date(TEST_NOW.getTime() + HOUR_IN_MS);

    const response = await cancelAs(owner, booking.id);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: booking.id,
      userId: owner.id,
      eventId: event.id,
      tickets: 2,
      totalPriceInPaise: 100_000,
      bookedAt: booking.bookedAt.toISOString(),
      status: 'cancelled',
      cancelledAt: cancelledAt.toISOString(),
    });
    expect(await storedBooking(booking.id)).toEqual({
      ...booking,
      status: 'cancelled',
      cancelledAt,
    });
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('[BR-8] rejects a second cancel with 409 BOOKING_ALREADY_CANCELLED and does not return the seats twice', async () => {
    await cancelAs(owner, booking.id);
    testClock.advanceBy(HOUR_IN_MS);

    const response = await cancelAs(owner, booking.id);

    expectError(response, 409, 'BOOKING_ALREADY_CANCELLED');
    expect(await seatsOf(event.id)).toBe(40);
    expect((await storedBooking(booking.id)).cancelledAt).toEqual(TEST_NOW);
  });

  it('[BR-8] lets only one of two simultaneous cancels through, returning the seats once', async () => {
    const responses = await Promise.all([cancelAs(owner, booking.id), cancelAs(owner, booking.id)]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const refused = responses.find((response) => response.status === 409)!;
    expectError(refused, 409, 'BOOKING_ALREADY_CANCELLED');
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('frees the seats for someone else to book', async () => {
    const lastSeats = await createEvent({ seatsAvailable: 2 });
    const other = await createUser();
    const held = await bookAs(owner, lastSeats.id, { tickets: 2 });
    expectError(await bookAs(other, lastSeats.id, { tickets: 2 }), 409, 'INSUFFICIENT_SEATS');

    await cancelAs(owner, held.body.id);
    const response = await bookAs(other, lastSeats.id, { tickets: 2 });

    expect(response.status).toBe(201);
    expect(await seatsOf(lastSeats.id)).toBe(0);
  });

  it.each([
    ['another user', createUser],
    ['an ADMIN', createAdmin],
  ])('[BR-6] rejects %s with 403 FORBIDDEN and changes nothing', async (_label, createCaller) => {
    const caller = await createCaller();

    const response = await cancelAs(caller, booking.id);

    expectError(response, 403, 'FORBIDDEN');
    await expectNotCancelled();
  });

  it('[BR-6] answers 403, not 409, when someone else tries an already cancelled booking', async () => {
    const other = await createUser();
    await cancelAs(owner, booking.id);

    const response = await cancelAs(other, booking.id);

    expectError(response, 403, 'FORBIDDEN');
  });

  it('[BR-7] rejects a cancel at the very moment the event starts and changes nothing', async () => {
    testClock.set(event.startsAt);

    const response = await cancelAs(owner, booking.id);

    expectError(response, 409, 'EVENT_ALREADY_STARTED');
    await expectNotCancelled();
  });

  it('[BR-7] accepts a cancel one millisecond before the event starts', async () => {
    testClock.set(new Date(event.startsAt.getTime() - 1));

    const response = await cancelAs(owner, booking.id);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('cancelled');
  });

  it('responds 404 NOT_FOUND for an id no booking has', async () => {
    const response = await cancelAs(owner, UNKNOWN_ID);

    expectBookingNotFound(response);
  });

  it('rejects an id that is not a uuid with 400 VALIDATION_ERROR', async () => {
    const response = await cancelAs(owner, 'not-a-uuid');

    expectValidationError(response, 'params.id');
  });

  it('rejects a request without a token with 401 UNAUTHORIZED and changes nothing', async () => {
    const response = await request(buildTestApp()).post(`/api/bookings/${booking.id}/cancel`);

    expectError(response, 401, 'UNAUTHORIZED');
    await expectNotCancelled();
  });
});
