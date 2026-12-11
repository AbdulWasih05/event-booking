import type { User } from '@prisma/client';
import type { Response } from 'supertest';
import { testClock } from './helpers/app';
import { expectError } from './helpers/assertions';
import { createUser } from './helpers/auth';
import { bookAs, seatsOf } from './helpers/bookings';
import { prisma, resetDb } from './helpers/db';
import { createEvent } from './helpers/events';

function createUsers(count: number): Promise<User[]> {
  return Promise.all(Array.from({ length: count }, () => createUser()));
}

function withStatus(responses: Response[], status: number): Response[] {
  return responses.filter((response) => response.status === status);
}

async function confirmedTickets(eventId: string): Promise<number> {
  const { _sum } = await prisma.booking.aggregate({
    where: { eventId, status: 'confirmed' },
    _sum: { tickets: true },
  });
  return _sum.tickets ?? 0;
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
});

afterAll(() => prisma.$disconnect());

describe('POST /api/events/:id/book, many requests at the same time', () => {
  it('[BR-3] sells the last 3 seats to exactly 3 of 10 simultaneous single-ticket requests', async () => {
    const event = await createEvent({ seatsAvailable: 3 });
    const users = await createUsers(10);

    const responses = await Promise.all(
      users.map((user) => bookAs(user, event.id, { tickets: 1 })),
    );

    expect(withStatus(responses, 201)).toHaveLength(3);
    const refused = withStatus(responses, 409);
    expect(refused).toHaveLength(7);
    refused.forEach((response) => expectError(response, 409, 'INSUFFICIENT_SEATS'));
    expect(await seatsOf(event.id)).toBe(0);
    expect(await confirmedTickets(event.id)).toBe(3);
  });

  it('[BR-3] never sells part of a request: 10 seats and 6 simultaneous requests for 4 leave 2', async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    const users = await createUsers(6);

    const responses = await Promise.all(
      users.map((user) => bookAs(user, event.id, { tickets: 4 })),
    );

    expect(withStatus(responses, 201)).toHaveLength(2);
    const refused = withStatus(responses, 409);
    expect(refused).toHaveLength(4);
    refused.forEach((response) => expectError(response, 409, 'INSUFFICIENT_SEATS'));
    expect(await seatsOf(event.id)).toBe(2);
    expect(await confirmedTickets(event.id)).toBe(8);
  });
});
