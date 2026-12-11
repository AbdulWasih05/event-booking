import type { User } from '@prisma/client';
import request, { type Response } from 'supertest';
import { buildTestApp, HOUR_IN_MS, TEST_NOW, testClock } from './helpers/app';
import { expectError } from './helpers/assertions';
import { bearer, createUser } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';
import { asJson, createEvent, daysFromNow } from './helpers/events';

let user: User;

function listEventsAs(caller: Pick<User, 'id' | 'role'>): Promise<Response> {
  return request(buildTestApp()).get('/api/events').set('Authorization', bearer(caller));
}

/** The event codes in response order. Checks the status first so a failed request reads as one. */
function codes(response: Response): string[] {
  expect(response.status).toBe(200);
  return response.body.map((event: { eventCode: string }) => event.eventCode);
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  user = await createUser();
});

afterAll(() => prisma.$disconnect());

describe('GET /api/events', () => {
  it('returns the upcoming events to a logged-in user', async () => {
    const event = await createEvent({ eventCode: 'CONC-01' });

    const response = await listEventsAs(user);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([asJson(event)]);
    expect(Object.keys(response.body[0]).sort()).toEqual([
      'category',
      'createdAt',
      'eventCode',
      'id',
      'name',
      'seatsAvailable',
      'startsAt',
      'ticketPriceInPaise',
      'updatedAt',
      'venue',
    ]);
  });

  it('returns an empty list when there are no events', async () => {
    const response = await listEventsAs(user);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('rejects a request without a token with 401 UNAUTHORIZED', async () => {
    await createEvent();

    const response = await request(buildTestApp()).get('/api/events');

    expectError(response, 401, 'UNAUTHORIZED');
  });

  it('[BR-12] leaves out events that have already started', async () => {
    await createEvent({ eventCode: 'PAST', startsAt: daysFromNow(-1) });
    await createEvent({ eventCode: 'UPCOMING', startsAt: daysFromNow(1) });

    const response = await listEventsAs(user);

    expect(codes(response)).toEqual(['UPCOMING']);
  });

  it('[BR-12] leaves out an event starting exactly now, and keeps one starting a millisecond later', async () => {
    await createEvent({ eventCode: 'STARTING-NOW', startsAt: TEST_NOW });
    await createEvent({ eventCode: 'JUST-AFTER', startsAt: new Date(TEST_NOW.getTime() + 1) });

    const response = await listEventsAs(user);

    expect(codes(response)).toEqual(['JUST-AFTER']);
  });

  it('[BR-12] sorts by startsAt, soonest first, whatever the insertion order', async () => {
    await createEvent({ eventCode: 'THIRD', startsAt: daysFromNow(30) });
    await createEvent({ eventCode: 'FIRST', startsAt: daysFromNow(1) });
    await createEvent({ eventCode: 'SECOND', startsAt: daysFromNow(7) });

    const response = await listEventsAs(user);

    expect(codes(response)).toEqual(['FIRST', 'SECOND', 'THIRD']);
  });

  it('[BR-12] takes "now" from the injected clock: an event drops off once it starts', async () => {
    await createEvent({
      eventCode: 'IN-ONE-HOUR',
      startsAt: new Date(TEST_NOW.getTime() + HOUR_IN_MS),
    });
    await createEvent({
      eventCode: 'IN-THREE-HOURS',
      startsAt: new Date(TEST_NOW.getTime() + 3 * HOUR_IN_MS),
    });

    testClock.advanceBy(2 * HOUR_IN_MS);
    const response = await listEventsAs(user);

    expect(codes(response)).toEqual(['IN-THREE-HOURS']);
  });

  it('still lists an upcoming event that is sold out', async () => {
    await createEvent({ eventCode: 'SOLD-OUT', seatsAvailable: 0 });

    const response = await listEventsAs(user);

    expect(codes(response)).toEqual(['SOLD-OUT']);
    expect(response.body[0].seatsAvailable).toBe(0);
  });
});
