import type { User } from '@prisma/client';
import request from 'supertest';
import { buildTestApp, TEST_NOW, testClock } from './helpers/app';
import { expectError, expectValidationError } from './helpers/assertions';
import { createAdmin, createUser } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';
import { createEventAs, validEventBody } from './helpers/events';

let admin: User;

beforeEach(async () => {
  testClock.reset();
  await resetDb();
  admin = await createAdmin();
});

afterAll(() => prisma.$disconnect());

describe('POST /api/events', () => {
  it('creates the event and responds 201 with it', async () => {
    const body = validEventBody();

    const response = await createEventAs(admin, body);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      ...body,
      id: expect.any(String),
      createdAt: TEST_NOW.toISOString(),
      updatedAt: TEST_NOW.toISOString(),
    });
    const stored = await prisma.event.findUniqueOrThrow({ where: { id: response.body.id } });
    expect(stored.eventCode).toBe('CONC-2027-01');
    expect(stored.startsAt.toISOString()).toBe(body.startsAt);
  });

  it('rejects a request without a token with 401 UNAUTHORIZED', async () => {
    const response = await request(buildTestApp()).post('/api/events').send(validEventBody());

    expectError(response, 401, 'UNAUTHORIZED');
    expect(await prisma.event.count()).toBe(0);
  });

  it('[BR-9] rejects a USER token with 403 FORBIDDEN and creates nothing', async () => {
    const user = await createUser();

    const response = await createEventAs(user, validEventBody());

    expectError(response, 403, 'FORBIDDEN');
    expect(await prisma.event.count()).toBe(0);
  });

  describe('eventCode', () => {
    it('uppercases the code before validating and storing it', async () => {
      const response = await createEventAs(admin, validEventBody({ eventCode: 'conc-2027-x9' }));

      expect(response.status).toBe(201);
      expect(response.body.eventCode).toBe('CONC-2027-X9');
    });

    it.each(['ABC', 'A'.repeat(20)])('accepts a code at the length limits: %s', async (code) => {
      const response = await createEventAs(admin, validEventBody({ eventCode: code }));

      expect(response.status).toBe(201);
    });

    it.each([
      ['shorter than 3 characters', 'AB'],
      ['longer than 20 characters', 'A'.repeat(21)],
      ['with an underscore', 'CONC_2027'],
      ['that is not a string', 12345],
    ])('[BR-11] rejects a code %s', async (_label, code) => {
      const response = await createEventAs(admin, validEventBody({ eventCode: code }));

      expectValidationError(response, 'body.eventCode');
      expect(await prisma.event.count()).toBe(0);
    });

    it('[BR-1] rejects a code another event already has with 409 EVENT_CODE_TAKEN', async () => {
      await createEventAs(admin, validEventBody());

      const response = await createEventAs(admin, validEventBody({ name: 'Another Event' }));

      expectError(response, 409, 'EVENT_CODE_TAKEN');
      expect(await prisma.event.count()).toBe(1);
    });

    it('[BR-1] rejects a code that differs from an existing one only in case', async () => {
      await createEventAs(admin, validEventBody({ eventCode: 'CONC-2027-01' }));

      const response = await createEventAs(admin, validEventBody({ eventCode: 'conc-2027-01' }));

      expectError(response, 409, 'EVENT_CODE_TAKEN');
      expect(await prisma.event.count()).toBe(1);
    });
  });
});
