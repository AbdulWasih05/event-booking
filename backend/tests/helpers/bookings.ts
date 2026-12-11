import type { Booking, User } from '@prisma/client';
import request, { type Response } from 'supertest';
import { buildTestApp } from './app';
import { bearer } from './auth';
import { prisma } from './db';

type Caller = Pick<User, 'id' | 'role'>;

export function bookAs(caller: Caller, eventId: string, body: unknown): Promise<Response> {
  return request(buildTestApp())
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', bearer(caller))
    .send(body as object);
}

export function cancelAs(caller: Caller, bookingId: string): Promise<Response> {
  return request(buildTestApp())
    .post(`/api/bookings/${bookingId}/cancel`)
    .set('Authorization', bearer(caller));
}

export function myBookingsAs(caller: Caller): Promise<Response> {
  return request(buildTestApp()).get('/api/bookings/me').set('Authorization', bearer(caller));
}

/** The event's seats as stored, read straight from the DB. */
export async function seatsOf(eventId: string): Promise<number> {
  return (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).seatsAvailable;
}

export function storedBooking(id: string): Promise<Booking> {
  return prisma.booking.findUniqueOrThrow({ where: { id } });
}

/** A 404 for a missing booking, as opposed to the catch-all 404 for a route that does not exist. */
export function expectBookingNotFound(response: Response): void {
  expect(response.status).toBe(404);
  expect(response.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Booking not found' } });
}
