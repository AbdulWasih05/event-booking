import type { Event, User } from '@prisma/client';
import request from 'supertest';
import { buildTestApp, HOUR_IN_MS, TEST_NOW, testClock } from './helpers/app';
import { expectError, expectEventNotFound, expectValidationError } from './helpers/assertions';
import { bearer, createAdmin, createUser } from './helpers/auth';
import { bookAs, myBookingsAs, seatsOf, storedBooking } from './helpers/bookings';
import { prisma, resetDb } from './helpers/db';
import { createEvent, UNKNOWN_ID } from './helpers/events';

let user: User;
let event: Event;

async function expectNothingBooked(): Promise<void> {
  expect(await prisma.booking.count()).toBe(0);
  expect(await seatsOf(event.id)).toBe(40);
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  user = await createUser();
  event = await createEvent({ seatsAvailable: 40, ticketPriceInPaise: 50_000 });
});

afterAll(() => prisma.$disconnect());

describe('POST /api/events/:id/book', () => {
  it('[BR-5] stores a confirmed booking with the price snapshot and responds 201 with it', async () => {
    testClock.advanceBy(HOUR_IN_MS);
    const bookedAt = new Date(TEST_NOW.getTime() + HOUR_IN_MS);

    const response = await bookAs(user, event.id, { tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: expect.any(String),
      userId: user.id,
      eventId: event.id,
      tickets: 2,
      totalPriceInPaise: 100_000,
      bookedAt: bookedAt.toISOString(),
      status: 'confirmed',
      cancelledAt: null,
    });
    expect(await storedBooking(response.body.id)).toEqual({
      id: response.body.id,
      userId: user.id,
      eventId: event.id,
      tickets: 2,
      totalPriceInPaise: 100_000,
      bookedAt,
      status: 'confirmed',
      cancelledAt: null,
    });
  });

  it('takes the booked tickets off the seats available, stamping the event from the clock', async () => {
    testClock.advanceBy(HOUR_IN_MS);

    await bookAs(user, event.id, { tickets: 2 });

    const stored = await prisma.event.findUniqueOrThrow({ where: { id: event.id } });
    expect(stored.seatsAvailable).toBe(38);
    expect(stored.updatedAt).toEqual(new Date(TEST_NOW.getTime() + HOUR_IN_MS));
  });

  it('[BR-5] keeps the stored total when an admin changes the ticket price afterwards', async () => {
    const admin = await createAdmin();
    const booked = await bookAs(user, event.id, { tickets: 3 });

    const priceChange = await request(buildTestApp())
      .put(`/api/events/${event.id}`)
      .set('Authorization', bearer(admin))
      .send({ ticketPriceInPaise: 99_900 });

    expect(priceChange.status).toBe(200);
    expect((await storedBooking(booked.body.id)).totalPriceInPaise).toBe(150_000);
    const mine = await myBookingsAs(user);
    expect(mine.body[0].totalPriceInPaise).toBe(150_000);
  });

  it('lets an ADMIN book too', async () => {
    const admin = await createAdmin();

    const response = await bookAs(admin, event.id, { tickets: 1 });

    expect(response.status).toBe(201);
    expect(response.body.userId).toBe(admin.id);
  });

  it.each([
    ['zero', { tickets: 0 }],
    ['a negative number', { tickets: -1 }],
    ['a fraction', { tickets: 1.5 }],
    ['a numeric string', { tickets: '2' }],
    ['a number too large to store', { tickets: 2_147_483_648 }],
    ['nothing', {}],
  ])(
    '[BR-2] rejects %s as tickets, leaving seats unchanged and nothing booked',
    async (_label, body) => {
      const response = await bookAs(user, event.id, body);

      expectValidationError(response, 'body.tickets');
      await expectNothingBooked();
    },
  );

  it('rejects an unknown field, leaving seats unchanged and nothing booked', async () => {
    const response = await bookAs(user, event.id, { tickets: 1, totalPriceInPaise: 1 });

    expectError(response, 400, 'VALIDATION_ERROR');
    await expectNothingBooked();
  });

  it('[BR-3] rejects a booking when tickets exceed seats available, leaving seats unchanged', async () => {
    const response = await bookAs(user, event.id, { tickets: 41 });

    expectError(response, 409, 'INSUFFICIENT_SEATS');
    await expectNothingBooked();
  });

  it('[BR-3] books exactly the remaining seats, leaving none', async () => {
    const response = await bookAs(user, event.id, { tickets: 40 });

    expect(response.status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
  });

  it('[BR-4] rejects a booking at the very moment the event starts, leaving seats unchanged', async () => {
    testClock.set(event.startsAt);

    const response = await bookAs(user, event.id, { tickets: 1 });

    expectError(response, 409, 'EVENT_ALREADY_STARTED');
    await expectNothingBooked();
  });

  it('[BR-4] accepts a booking one millisecond before the event starts', async () => {
    testClock.set(new Date(event.startsAt.getTime() - 1));

    const response = await bookAs(user, event.id, { tickets: 1 });

    expect(response.status).toBe(201);
  });

  it('[BR-4] answers EVENT_ALREADY_STARTED, not INSUFFICIENT_SEATS, for an event that has started and is sold out', async () => {
    const over = await createEvent({ seatsAvailable: 0 });
    testClock.set(over.startsAt);

    const response = await bookAs(user, over.id, { tickets: 1 });

    expectError(response, 409, 'EVENT_ALREADY_STARTED');
    expect(await prisma.booking.count()).toBe(0);
  });

  it('rejects a valid token whose user no longer exists with 401 UNAUTHORIZED, leaving seats unchanged', async () => {
    const deletedUser = { id: UNKNOWN_ID, role: 'USER' };

    const response = await bookAs(deletedUser, event.id, { tickets: 1 });

    expectError(response, 401, 'UNAUTHORIZED');
    await expectNothingBooked();
  });

  it('rejects a total too large to store with 400 VALIDATION_ERROR, not a server error', async () => {
    const costly = await createEvent({ ticketPriceInPaise: 1_500_000_000, seatsAvailable: 10 });

    const response = await bookAs(user, costly.id, { tickets: 2 });

    expectValidationError(response, 'body.tickets');
    expect(await prisma.booking.count()).toBe(0);
    expect(await seatsOf(costly.id)).toBe(10);
  });

  it('responds 404 NOT_FOUND for an id no event has', async () => {
    const response = await bookAs(user, UNKNOWN_ID, { tickets: 1 });

    expectEventNotFound(response);
  });

  it('rejects an id that is not a uuid with 400 VALIDATION_ERROR', async () => {
    const response = await bookAs(user, 'not-a-uuid', { tickets: 1 });

    expectValidationError(response, 'params.id');
  });

  it('rejects a request without a token with 401 UNAUTHORIZED', async () => {
    const response = await request(buildTestApp())
      .post(`/api/events/${event.id}/book`)
      .send({ tickets: 1 });

    expectError(response, 401, 'UNAUTHORIZED');
    await expectNothingBooked();
  });
});
