import type { User } from '@prisma/client';
import { TEST_NOW, testClock } from './helpers/app';
import { expectError, expectValidationError } from './helpers/assertions';
import { createAdmin } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';
import { createEventAs, validEventBody } from './helpers/events';

const SECOND_IN_MS = 1000;
const MAX_INT32 = 2_147_483_647;
const MAX_SEATS = 1_000_000;

let admin: User;

function without(field: string): Record<string, unknown> {
  const body = validEventBody();
  delete body[field];
  return body;
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  admin = await createAdmin();
});

afterAll(() => prisma.$disconnect());

describe('POST /api/events, validation', () => {
  describe('field validation', () => {
    it.each([
      'eventCode',
      'name',
      'venue',
      'category',
      'startsAt',
      'ticketPriceInPaise',
      'seatsAvailable',
    ])('[BR-11] rejects a body without %s', async (field) => {
      const response = await createEventAs(admin, without(field));

      expectValidationError(response, `body.${field}`);
      expect(await prisma.event.count()).toBe(0);
    });

    it('[BR-11] rejects a category that is not in the list', async () => {
      const response = await createEventAs(admin, validEventBody({ category: 'comedy' }));

      expectValidationError(response, 'body.category');
    });

    it('[BR-11] accepts a category from the list other than the default one', async () => {
      const response = await createEventAs(admin, validEventBody({ category: 'theatre' }));

      expect(response.status).toBe(201);
      expect(response.body.category).toBe('theatre');
    });

    it.each(['name', 'venue'])('[BR-11] rejects a blank %s', async (field) => {
      const response = await createEventAs(admin, validEventBody({ [field]: '   ' }));

      expectValidationError(response, `body.${field}`);
    });

    it.each(['name', 'venue'])('[BR-11] rejects a %s longer than 200 characters', async (field) => {
      const response = await createEventAs(admin, validEventBody({ [field]: 'a'.repeat(201) }));

      expectValidationError(response, `body.${field}`);
    });

    it('trims the name and venue', async () => {
      const response = await createEventAs(
        admin,
        validEventBody({ name: '  Monsoon Ragas ', venue: ' NCPA, Mumbai  ' }),
      );

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ name: 'Monsoon Ragas', venue: 'NCPA, Mumbai' });
    });

    describe.each(['ticketPriceInPaise', 'seatsAvailable'])('%s', (field) => {
      it.each([
        ['a negative number', -1],
        ['a fraction', 10.5],
        ['a numeric string', '100'],
      ])('[BR-11] rejects %s', async (_label, value) => {
        const response = await createEventAs(admin, validEventBody({ [field]: value }));

        expectValidationError(response, `body.${field}`);
        expect(await prisma.event.count()).toBe(0);
      });

      it('[BR-11] accepts zero', async () => {
        const response = await createEventAs(admin, validEventBody({ [field]: 0 }));

        expect(response.status).toBe(201);
        expect(response.body[field]).toBe(0);
      });
    });

    it('[BR-11] rejects a price too large for the database column with 400, not a 500', async () => {
      const response = await createEventAs(
        admin,
        validEventBody({ ticketPriceInPaise: MAX_INT32 + 1 }),
      );

      expectValidationError(response, 'body.ticketPriceInPaise');
    });

    it('[BR-11] rejects more than 1,000,000 seats', async () => {
      const tooMany = await createEventAs(admin, validEventBody({ seatsAvailable: MAX_SEATS + 1 }));
      const atLimit = await createEventAs(admin, validEventBody({ seatsAvailable: MAX_SEATS }));

      expectValidationError(tooMany, 'body.seatsAvailable');
      expect(atLimit.status).toBe(201);
    });

    it('rejects an unknown field', async () => {
      const response = await createEventAs(admin, validEventBody({ organiser: 'Someone' }));

      expectError(response, 400, 'VALIDATION_ERROR');
      expect(response.body.error.details).toEqual([
        { path: 'body', message: expect.stringContaining('organiser') },
      ]);
      expect(await prisma.event.count()).toBe(0);
    });
  });

  describe('startsAt', () => {
    it.each([
      ['text that is not a date', 'next friday'],
      ['an impossible date', '2027-13-45T10:00:00.000Z'],
      ['a date without a time', '2027-03-01'],
      ['a date-time without a timezone', '2027-03-01T10:00:00'],
    ])('[BR-11] rejects %s', async (_label, startsAt) => {
      const response = await createEventAs(admin, validEventBody({ startsAt }));

      expectValidationError(response, 'body.startsAt');
      expect(await prisma.event.count()).toBe(0);
    });

    it('[BR-11] rejects a startsAt in the past', async () => {
      const startsAt = new Date(TEST_NOW.getTime() - SECOND_IN_MS).toISOString();

      const response = await createEventAs(admin, validEventBody({ startsAt }));

      expectValidationError(response, 'body.startsAt');
      expect(await prisma.event.count()).toBe(0);
    });

    it('[BR-11] rejects a startsAt equal to now: it must be strictly in the future', async () => {
      const response = await createEventAs(
        admin,
        validEventBody({ startsAt: TEST_NOW.toISOString() }),
      );

      expectValidationError(response, 'body.startsAt');
    });

    it('[BR-11] accepts a startsAt one second from now', async () => {
      const startsAt = new Date(TEST_NOW.getTime() + SECOND_IN_MS).toISOString();

      const response = await createEventAs(admin, validEventBody({ startsAt }));

      expect(response.status).toBe(201);
      expect(response.body.startsAt).toBe(startsAt);
    });

    it('[BR-11] judges the future by the injected clock, not the wall clock', async () => {
      const startsAt = '2031-06-01T10:00:00.000Z';
      testClock.set(new Date('2031-06-01T10:00:01.000Z'));

      const response = await createEventAs(admin, validEventBody({ startsAt }));

      expectValidationError(response, 'body.startsAt');
    });

    it('stores a startsAt given with a UTC offset as the same instant in UTC', async () => {
      const response = await createEventAs(
        admin,
        validEventBody({ startsAt: '2027-03-01T18:00:00+05:30' }),
      );

      expect(response.status).toBe(201);
      expect(response.body.startsAt).toBe('2027-03-01T12:30:00.000Z');
    });
  });
});
