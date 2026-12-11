import type { Event, User } from '@prisma/client';
import request, { type Response } from 'supertest';
import { buildTestApp, HOUR_IN_MS, TEST_NOW, testClock } from './helpers/app';
import { expectError, expectEventNotFound, expectValidationError } from './helpers/assertions';
import { bearer, createAdmin, createUser } from './helpers/auth';
import { seatsOf } from './helpers/bookings';
import { prisma, resetDb } from './helpers/db';
import { asJson, createEvent, UNKNOWN_ID } from './helpers/events';

const MAX_SEATS = 1_000_000;

let admin: User;
let event: Event;

function addSeatsAs(
  caller: Pick<User, 'id' | 'role'>,
  id: string,
  body: unknown,
): Promise<Response> {
  return request(buildTestApp())
    .post(`/api/events/${id}/add-seats`)
    .set('Authorization', bearer(caller))
    .send(body as object);
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  admin = await createAdmin();
  event = await createEvent({ seatsAvailable: 40 });
});

afterAll(() => prisma.$disconnect());

describe('POST /api/events/:id/add-seats', () => {
  it('adds the seats and responds 200 with the event', async () => {
    testClock.advanceBy(HOUR_IN_MS);

    const response = await addSeatsAs(admin, event.id, { seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ...asJson(event),
      seatsAvailable: 90,
      updatedAt: new Date(TEST_NOW.getTime() + HOUR_IN_MS).toISOString(),
    });
    expect(await seatsOf(event.id)).toBe(90);
  });

  it('adds seats to a sold-out event', async () => {
    const soldOut = await createEvent({ seatsAvailable: 0 });

    const response = await addSeatsAs(admin, soldOut.id, { seats: 25 });

    expect(response.status).toBe(200);
    expect(response.body.seatsAvailable).toBe(25);
  });

  it('changes only the event it was asked to', async () => {
    const other = await createEvent({ seatsAvailable: 10 });

    await addSeatsAs(admin, event.id, { seats: 5 });

    expect(await seatsOf(other.id)).toBe(10);
  });

  it('counts every one of several simultaneous additions', async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => addSeatsAs(admin, event.id, { seats: 10 })),
    );

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 200, 200]);
    expect(await seatsOf(event.id)).toBe(90);
  });

  it('rejects a request without a token with 401 UNAUTHORIZED', async () => {
    const response = await request(buildTestApp())
      .post(`/api/events/${event.id}/add-seats`)
      .send({ seats: 50 });

    expectError(response, 401, 'UNAUTHORIZED');
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('[BR-9] rejects a USER token with 403 FORBIDDEN and adds nothing', async () => {
    const user = await createUser();

    const response = await addSeatsAs(user, event.id, { seats: 50 });

    expectError(response, 403, 'FORBIDDEN');
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('responds 404 NOT_FOUND for an id no event has', async () => {
    const response = await addSeatsAs(admin, UNKNOWN_ID, { seats: 50 });

    expectEventNotFound(response);
  });

  it('rejects an id that is not a uuid with 400 VALIDATION_ERROR', async () => {
    const response = await addSeatsAs(admin, 'not-a-uuid', { seats: 50 });

    expectValidationError(response, 'params.id');
  });

  it('[BR-10] accepts one seat, the smallest amount allowed', async () => {
    const response = await addSeatsAs(admin, event.id, { seats: 1 });

    expect(response.status).toBe(200);
    expect(response.body.seatsAvailable).toBe(41);
  });

  it.each([
    ['zero', 0],
    ['a negative number', -5],
    ['a fraction', 1.5],
    ['a numeric string', '10'],
  ])('[BR-10] rejects %s and leaves the seats unchanged', async (_label, seats) => {
    const response = await addSeatsAs(admin, event.id, { seats });

    expectValidationError(response, 'body.seats');
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('[BR-10] rejects a body without seats', async () => {
    const response = await addSeatsAs(admin, event.id, {});

    expectValidationError(response, 'body.seats');
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('rejects an unknown field and leaves the seats unchanged', async () => {
    const response = await addSeatsAs(admin, event.id, { seats: 10, seatsAvailable: 999 });

    expectError(response, 400, 'VALIDATION_ERROR');
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('rejects an addition that would take the event past 1,000,000 seats, leaving them unchanged', async () => {
    const response = await addSeatsAs(admin, event.id, { seats: MAX_SEATS - 39 });

    expectValidationError(response, 'body.seats');
    expect(await seatsOf(event.id)).toBe(40);
  });

  it('accepts an addition that takes the event to exactly 1,000,000 seats', async () => {
    const response = await addSeatsAs(admin, event.id, { seats: MAX_SEATS - 40 });

    expect(response.status).toBe(200);
    expect(response.body.seatsAvailable).toBe(MAX_SEATS);
  });
});
