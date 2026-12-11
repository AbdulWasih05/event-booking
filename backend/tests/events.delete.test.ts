import type { Event, User } from '@prisma/client';
import request, { type Response } from 'supertest';
import { buildTestApp, testClock } from './helpers/app';
import { expectError, expectEventNotFound, expectValidationError } from './helpers/assertions';
import { bearer, createAdmin, createUser } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';
import { createBooking, createEvent, UNKNOWN_ID } from './helpers/events';

let admin: User;
let user: User;
let event: Event;

function deleteEventAs(caller: Pick<User, 'id' | 'role'>, id: string): Promise<Response> {
  return request(buildTestApp()).delete(`/api/events/${id}`).set('Authorization', bearer(caller));
}

function eventExists(): Promise<boolean> {
  return prisma.event.count({ where: { id: event.id } }).then((count) => count === 1);
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  admin = await createAdmin();
  user = await createUser();
  event = await createEvent();
});

afterAll(() => prisma.$disconnect());

describe('DELETE /api/events/:id', () => {
  it('deletes the event and responds 204 with no body', async () => {
    const other = await createEvent();

    const response = await deleteEventAs(admin, event.id);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(await eventExists()).toBe(false);
    expect(await prisma.event.count({ where: { id: other.id } })).toBe(1);
  });

  it('rejects a request without a token with 401 UNAUTHORIZED', async () => {
    const response = await request(buildTestApp()).delete(`/api/events/${event.id}`);

    expectError(response, 401, 'UNAUTHORIZED');
    expect(await eventExists()).toBe(true);
  });

  it('[BR-9] rejects a USER token with 403 FORBIDDEN and keeps the event', async () => {
    const response = await deleteEventAs(user, event.id);

    expectError(response, 403, 'FORBIDDEN');
    expect(await eventExists()).toBe(true);
  });

  it('responds 404 NOT_FOUND for an id no event has', async () => {
    const response = await deleteEventAs(admin, UNKNOWN_ID);

    expectEventNotFound(response);
    expect(await eventExists()).toBe(true);
  });

  it('responds 404 NOT_FOUND when the event was already deleted', async () => {
    await deleteEventAs(admin, event.id);

    const response = await deleteEventAs(admin, event.id);

    expectEventNotFound(response);
  });

  it('rejects an id that is not a uuid with 400 VALIDATION_ERROR', async () => {
    const response = await deleteEventAs(admin, 'not-a-uuid');

    expectValidationError(response, 'params.id');
  });

  it('[BR-13] refuses to delete an event with a confirmed booking: 409 EVENT_HAS_BOOKINGS', async () => {
    const booking = await createBooking({ user, event });

    const response = await deleteEventAs(admin, event.id);

    expectError(response, 409, 'EVENT_HAS_BOOKINGS');
    expect(await eventExists()).toBe(true);
    expect(await prisma.booking.findUnique({ where: { id: booking.id } })).toEqual(booking);
  });

  it('[BR-13] keeps every booking when a confirmed one blocks the delete, cancelled ones included', async () => {
    await createBooking({ user, event, status: 'cancelled' });
    await createBooking({ user, event, status: 'confirmed' });

    const response = await deleteEventAs(admin, event.id);

    expectError(response, 409, 'EVENT_HAS_BOOKINGS');
    expect(await eventExists()).toBe(true);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(2);
  });

  it('[BR-13] deletes an event whose bookings are all cancelled, and those bookings with it', async () => {
    await createBooking({ user, event, status: 'cancelled' });
    await createBooking({ user: await createUser(), event, status: 'cancelled' });

    const response = await deleteEventAs(admin, event.id);

    expect(response.status).toBe(204);
    expect(await eventExists()).toBe(false);
    expect(await prisma.booking.count({ where: { eventId: event.id } })).toBe(0);
  });

  it('leaves the bookings of other events alone', async () => {
    const other = await createEvent();
    await createBooking({ user, event: other, status: 'confirmed' });
    await createBooking({ user, event: other, status: 'cancelled' });
    await createBooking({ user, event, status: 'cancelled' });

    const response = await deleteEventAs(admin, event.id);

    expect(response.status).toBe(204);
    expect(await prisma.booking.count({ where: { eventId: other.id } })).toBe(2);
  });
});
