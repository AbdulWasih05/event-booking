import type { Event, User } from '@prisma/client';
import request, { type Response } from 'supertest';
import { buildTestApp, HOUR_IN_MS, TEST_NOW, testClock } from './helpers/app';
import { expectError, expectEventNotFound, expectValidationError } from './helpers/assertions';
import { bearer, createAdmin, createUser } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';
import { asJson, createEvent, daysFromNow, UNKNOWN_ID } from './helpers/events';

let admin: User;
let event: Event;

function updateEventAs(
  user: Pick<User, 'id' | 'role'>,
  id: string,
  body: unknown,
): Promise<Response> {
  return request(buildTestApp())
    .put(`/api/events/${id}`)
    .set('Authorization', bearer(user))
    .send(body as object);
}

function stored(): Promise<Event> {
  return prisma.event.findUniqueOrThrow({ where: { id: event.id } });
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  admin = await createAdmin();
  event = await createEvent({ eventCode: 'CONC-01', name: 'Rock Night', seatsAvailable: 40 });
});

afterAll(() => prisma.$disconnect());

describe('PUT /api/events/:id', () => {
  it('changes only the fields in the body and responds 200 with the event', async () => {
    testClock.advanceBy(HOUR_IN_MS);

    const response = await updateEventAs(admin, event.id, { name: 'Rock Night Reloaded' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ...asJson(event),
      name: 'Rock Night Reloaded',
      updatedAt: new Date(TEST_NOW.getTime() + HOUR_IN_MS).toISOString(),
    });
    expect(asJson(await stored())).toEqual(response.body);
  });

  it.each([
    ['eventCode', 'CONC-02'],
    ['name', 'Jazz Evening'],
    ['venue', 'Blue Frog, Pune'],
    ['category', 'theatre'],
    ['startsAt', '2027-06-01T18:00:00.000Z'],
    ['ticketPriceInPaise', 0],
  ])('updates %s on its own', async (field, value) => {
    const response = await updateEventAs(admin, event.id, { [field]: value });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ...asJson(event), [field]: value });
  });

  it('updates several fields at once', async () => {
    const changes = { venue: 'NCPA, Mumbai', category: 'theatre', ticketPriceInPaise: 99_900 };

    const response = await updateEventAs(admin, event.id, changes);

    expect(response.status).toBe(200);
    expect(asJson(await stored())).toEqual({ ...asJson(event), ...changes });
  });

  it('uppercases a new eventCode', async () => {
    const response = await updateEventAs(admin, event.id, { eventCode: 'conc-new' });

    expect(response.status).toBe(200);
    expect(response.body.eventCode).toBe('CONC-NEW');
  });

  it('updates other fields of an event that has already started', async () => {
    const started = await createEvent({ startsAt: daysFromNow(-1) });

    const response = await updateEventAs(admin, started.id, { venue: 'Moved Indoors' });

    expect(response.status).toBe(200);
    expect(response.body.venue).toBe('Moved Indoors');
  });

  it('rejects a request without a token with 401 UNAUTHORIZED', async () => {
    const response = await request(buildTestApp())
      .put(`/api/events/${event.id}`)
      .send({ name: 'Changed' });

    expectError(response, 401, 'UNAUTHORIZED');
    expect(await stored()).toEqual(event);
  });

  it('[BR-9] rejects a USER token with 403 FORBIDDEN and changes nothing', async () => {
    const user = await createUser();

    const response = await updateEventAs(user, event.id, { name: 'Changed' });

    expectError(response, 403, 'FORBIDDEN');
    expect(await stored()).toEqual(event);
  });

  it('responds 404 NOT_FOUND for an id no event has', async () => {
    const response = await updateEventAs(admin, UNKNOWN_ID, { name: 'Changed' });

    expectEventNotFound(response);
  });

  it('rejects an id that is not a uuid with 400 VALIDATION_ERROR', async () => {
    const response = await updateEventAs(admin, 'not-a-uuid', { name: 'Changed' });

    expectValidationError(response, 'params.id');
  });

  describe('event code uniqueness', () => {
    it('[BR-1] rejects changing the code to one another event has with 409 EVENT_CODE_TAKEN', async () => {
      await createEvent({ eventCode: 'CONC-02' });

      const response = await updateEventAs(admin, event.id, { eventCode: 'CONC-02', name: 'New' });

      expectError(response, 409, 'EVENT_CODE_TAKEN');
      expect(await stored()).toEqual(event);
    });

    it('[BR-1] rejects a code that differs from another event’s only in case', async () => {
      await createEvent({ eventCode: 'CONC-02' });

      const response = await updateEventAs(admin, event.id, { eventCode: 'conc-02' });

      expectError(response, 409, 'EVENT_CODE_TAKEN');
      expect((await stored()).eventCode).toBe('CONC-01');
    });

    it('[BR-1] lets an event keep its own code', async () => {
      const response = await updateEventAs(admin, event.id, {
        eventCode: 'CONC-01',
        name: 'Renamed',
      });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ eventCode: 'CONC-01', name: 'Renamed' });
    });
  });

  describe('seats', () => {
    it('[BR-14] rejects seatsAvailable in the body with 400 and leaves the seats unchanged', async () => {
      const response = await updateEventAs(admin, event.id, { seatsAvailable: 500 });

      expectError(response, 400, 'VALIDATION_ERROR');
      expect(response.body.error.details).toEqual([
        { path: 'body', message: expect.stringContaining('seatsAvailable') },
      ]);
      expect((await stored()).seatsAvailable).toBe(40);
    });

    it('[BR-14] applies none of the other changes when seatsAvailable is sent with them', async () => {
      const response = await updateEventAs(admin, event.id, { name: 'Changed', seatsAvailable: 0 });

      expectError(response, 400, 'VALIDATION_ERROR');
      expect(await stored()).toEqual(event);
    });
  });

  describe('field validation', () => {
    it.each([
      ['eventCode', 'AB'],
      ['name', '   '],
      ['venue', ''],
      ['category', 'comedy'],
      ['startsAt', 'next friday'],
      ['ticketPriceInPaise', -1],
    ])('[BR-11] rejects %s = %j and changes nothing', async (field, value) => {
      const response = await updateEventAs(admin, event.id, { venue: 'Changed', [field]: value });

      expectValidationError(response, `body.${field}`);
      expect(await stored()).toEqual(event);
    });

    it('[BR-11] rejects a new startsAt that is not in the future', async () => {
      const response = await updateEventAs(admin, event.id, {
        startsAt: TEST_NOW.toISOString(),
        name: 'Changed',
      });

      expectValidationError(response, 'body.startsAt');
      expect(await stored()).toEqual(event);
    });

    it('rejects an unknown field', async () => {
      const response = await updateEventAs(admin, event.id, { name: 'Changed', organiser: 'X' });

      expectError(response, 400, 'VALIDATION_ERROR');
      expect(await stored()).toEqual(event);
    });

    it('rejects id in the body', async () => {
      const response = await updateEventAs(admin, event.id, { id: 'anything' });

      expectError(response, 400, 'VALIDATION_ERROR');
      expect(await stored()).toEqual(event);
    });

    it('rejects an empty body with 400 VALIDATION_ERROR', async () => {
      const response = await updateEventAs(admin, event.id, {});

      expectError(response, 400, 'VALIDATION_ERROR');
      expect(await stored()).toEqual(event);
    });
  });
});
