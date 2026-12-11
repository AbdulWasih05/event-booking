import type { User } from '@prisma/client';
import request, { type Response } from 'supertest';
import { buildTestApp, testClock } from './helpers/app';
import { expectError, expectValidationError } from './helpers/assertions';
import { bearer, createUser } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';
import { asJson, createEvent } from './helpers/events';

// TEST_NOW is 2027-01-15T10:00Z, so everything in the catalogue except PAST is upcoming.
const CATALOGUE = [
  {
    eventCode: 'ROCK',
    name: 'Rock Night',
    venue: 'Phoenix Arena, Mumbai',
    category: 'concert',
    startsAt: new Date('2027-02-10T18:00:00.000Z'),
    ticketPriceInPaise: 150_000,
  },
  {
    eventCode: 'JAZZ',
    name: 'Jazz Evening',
    venue: 'Blue Frog, Pune',
    category: 'concert',
    startsAt: new Date('2027-03-05T19:30:00.000Z'),
    ticketPriceInPaise: 80_000,
  },
  {
    eventCode: 'TECH',
    name: 'Tech Summit',
    venue: 'Convention Centre, Bengaluru',
    category: 'conference',
    startsAt: new Date('2027-04-20T09:00:00.000Z'),
    ticketPriceInPaise: 500_000,
  },
  {
    eventCode: 'RUN',
    name: 'City Marathon',
    venue: 'Marine Drive, Mumbai',
    category: 'sports',
    startsAt: new Date('2027-02-28T05:00:00.000Z'),
    ticketPriceInPaise: 0,
  },
  {
    eventCode: 'PAST',
    name: 'Rock Reunion',
    venue: 'Phoenix Arena, Mumbai',
    category: 'concert',
    startsAt: new Date('2027-01-10T18:00:00.000Z'),
    ticketPriceInPaise: 150_000,
  },
];

let user: User;

function search(query: Record<string, string | string[]>): Promise<Response> {
  return request(buildTestApp())
    .get('/api/events/search')
    .query(query)
    .set('Authorization', bearer(user));
}

/** Runs the search and returns the matching event codes, in response order. */
async function searchCodes(query: Record<string, string>): Promise<string[]> {
  const response = await search(query);
  expect(response.status).toBe(200);
  return response.body.map((event: { eventCode: string }) => event.eventCode);
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  user = await createUser();
  for (const event of CATALOGUE) {
    await createEvent(event);
  }
});

afterAll(() => prisma.$disconnect());

describe('GET /api/events/search', () => {
  it('rejects a request without a token with 401 UNAUTHORIZED', async () => {
    const response = await request(buildTestApp()).get('/api/events/search');

    expectError(response, 401, 'UNAUTHORIZED');
  });

  it('[BR-12] returns every upcoming event, soonest first, when no filter is given', async () => {
    expect(await searchCodes({})).toEqual(['ROCK', 'RUN', 'JAZZ', 'TECH']);
  });

  it('returns whole events, in the same shape as the list', async () => {
    const rock = await prisma.event.findUniqueOrThrow({ where: { eventCode: 'ROCK' } });

    const response = await search({ name: 'Rock Night' });

    expect(response.body).toEqual([asJson(rock)]);
  });

  it('[BR-12] leaves out an event that has started even when it matches the filters', async () => {
    expect(await searchCodes({ name: 'rock', venue: 'phoenix' })).toEqual(['ROCK']);
  });

  it('returns an empty list when nothing matches', async () => {
    expect(await searchCodes({ name: 'opera' })).toEqual([]);
  });

  describe('single filters', () => {
    it('name: matches part of the name, ignoring case', async () => {
      expect(await searchCodes({ name: 'NIGHT' })).toEqual(['ROCK']);
      expect(await searchCodes({ name: 'e' })).toEqual(['JAZZ', 'TECH']);
    });

    it('venue: matches part of the venue, ignoring case', async () => {
      expect(await searchCodes({ venue: 'mumbai' })).toEqual(['ROCK', 'RUN']);
    });

    it('name: treats % as a literal character, not a wildcard', async () => {
      await createEvent({ eventCode: 'SALE', name: '50% Off Gala' });

      expect(await searchCodes({ name: '%' })).toEqual(['SALE']);
    });

    it('name: treats _ as a literal character, not a wildcard', async () => {
      await createEvent({ eventCode: 'SNAKE', name: 'Open_Mic' });

      expect(await searchCodes({ name: '_' })).toEqual(['SNAKE']);
    });

    it('venue: treats % and _ as literal characters', async () => {
      await createEvent({ eventCode: 'ODD', venue: 'Hall_7 (100% Live)' });

      expect(await searchCodes({ venue: '%' })).toEqual(['ODD']);
      expect(await searchCodes({ venue: '_' })).toEqual(['ODD']);
    });

    it('name: ignores case for non-ASCII letters too', async () => {
      await createEvent({ eventCode: 'CAFE', name: 'CAFÉ Night' });

      expect(await searchCodes({ name: 'café' })).toEqual(['CAFE']);
    });

    it('venue: ignores case for non-ASCII letters too', async () => {
      await createEvent({ eventCode: 'CAFE', venue: 'CAFÉ Zoe, Mumbai' });

      expect(await searchCodes({ venue: 'café zoe' })).toEqual(['CAFE']);
    });

    it('category: matches the category exactly', async () => {
      expect(await searchCodes({ category: 'concert' })).toEqual(['ROCK', 'JAZZ']);
      expect(await searchCodes({ category: 'theatre' })).toEqual([]);
    });

    it('from: keeps events starting at or after that instant', async () => {
      expect(await searchCodes({ from: '2027-03-05T19:30:00.000Z' })).toEqual(['JAZZ', 'TECH']);
      expect(await searchCodes({ from: '2027-03-05T19:30:00.001Z' })).toEqual(['TECH']);
    });

    it('to: keeps events starting at or before that instant', async () => {
      expect(await searchCodes({ to: '2027-02-28T05:00:00.000Z' })).toEqual(['ROCK', 'RUN']);
      expect(await searchCodes({ to: '2027-02-28T04:59:59.999Z' })).toEqual(['ROCK']);
    });

    it('from: a date without a time starts at the beginning of that UTC day', async () => {
      expect(await searchCodes({ from: '2027-03-05' })).toEqual(['JAZZ', 'TECH']);
      expect(await searchCodes({ from: '2027-03-06' })).toEqual(['TECH']);
    });

    it('to: a date without a time covers that whole UTC day', async () => {
      expect(await searchCodes({ to: '2027-02-10' })).toEqual(['ROCK']);
      expect(await searchCodes({ to: '2027-02-09' })).toEqual([]);
    });

    it('from and to on the same day return that day’s events', async () => {
      expect(await searchCodes({ from: '2027-02-28', to: '2027-02-28' })).toEqual(['RUN']);
    });

    it('minPriceInPaise: keeps events costing that much or more', async () => {
      expect(await searchCodes({ minPriceInPaise: '150000' })).toEqual(['ROCK', 'TECH']);
      expect(await searchCodes({ minPriceInPaise: '150001' })).toEqual(['TECH']);
    });

    it('maxPriceInPaise: keeps events costing that much or less', async () => {
      expect(await searchCodes({ maxPriceInPaise: '80000' })).toEqual(['RUN', 'JAZZ']);
      expect(await searchCodes({ maxPriceInPaise: '0' })).toEqual(['RUN']);
    });
  });

  describe('combined filters', () => {
    it('combines the filters with AND', async () => {
      expect(await searchCodes({ category: 'concert', venue: 'mumbai' })).toEqual(['ROCK']);
      expect(await searchCodes({ venue: 'mumbai', maxPriceInPaise: '100000' })).toEqual(['RUN']);
    });

    it('applies a date range and a price range together', async () => {
      const codes = await searchCodes({
        from: '2027-02-01',
        to: '2027-03-31',
        minPriceInPaise: '50000',
        maxPriceInPaise: '200000',
      });

      expect(codes).toEqual(['ROCK', 'JAZZ']);
    });

    it('applies all seven filters at once', async () => {
      const codes = await searchCodes({
        name: 'jazz',
        venue: 'pune',
        category: 'concert',
        from: '2027-03-01',
        to: '2027-03-31',
        minPriceInPaise: '80000',
        maxPriceInPaise: '80000',
      });

      expect(codes).toEqual(['JAZZ']);
    });

    it('returns nothing when one of the filters excludes an otherwise matching event', async () => {
      expect(await searchCodes({ name: 'jazz', category: 'sports' })).toEqual([]);
    });
  });

  describe('invalid parameters', () => {
    it.each([
      ['category', 'comedy'],
      ['from', 'tomorrow'],
      ['from', '2027-02-30'],
      ['to', '2027-03-01T10:00:00'],
      ['minPriceInPaise', '10.5'],
      ['minPriceInPaise', '-1'],
      ['maxPriceInPaise', '1e3'],
      ['maxPriceInPaise', ''],
      ['maxPriceInPaise', '99999999999'],
      ['name', ''],
      ['venue', '   '],
    ])('rejects %s=%j with 400 VALIDATION_ERROR', async (param, value) => {
      const response = await search({ [param]: value });

      expectValidationError(response, `query.${param}`);
    });

    it('rejects an unknown query parameter', async () => {
      const response = await search({ city: 'Mumbai' });

      expectError(response, 400, 'VALIDATION_ERROR');
      expect(response.body.error.details).toEqual([
        { path: 'query', message: expect.stringContaining('city') },
      ]);
    });

    it('rejects a parameter given twice', async () => {
      const response = await search({ category: ['concert', 'sports'] });

      expectValidationError(response, 'query.category');
    });

    it('rejects a from that is after to', async () => {
      const response = await search({ from: '2027-03-01', to: '2027-02-01' });

      expectValidationError(response, 'query.from');
    });

    it('rejects a minPriceInPaise above maxPriceInPaise', async () => {
      const response = await search({ minPriceInPaise: '2000', maxPriceInPaise: '1000' });

      expectValidationError(response, 'query.minPriceInPaise');
    });

    it('accepts equal bounds', async () => {
      const response = await search({
        from: '2027-02-10T18:00:00.000Z',
        to: '2027-02-10T18:00:00.000Z',
        minPriceInPaise: '150000',
        maxPriceInPaise: '150000',
      });

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
    });
  });
});
