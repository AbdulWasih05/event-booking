import express, { type Express } from 'express';
import jwt from 'jsonwebtoken';
import request, { type Response } from 'supertest';
import { createRequireAuth, requireAdmin } from '../src/auth/middleware';
import { errorHandler } from '../src/errors';
import { buildTestApp, HOUR_IN_MS, TEST_JWT_SECRET, TEST_NOW, testClock } from './helpers/app';
import { bearer, createAdmin, createUser, DEFAULT_PASSWORD, tokenFor } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';

const SECOND_IN_MS = 1000;

/** A throwaway app: the real middleware and error handler around two routes that echo who is calling. */
function buildApp(): Express {
  const requireAuth = createRequireAuth({ jwtSecret: TEST_JWT_SECRET, clock: testClock });
  const app = express();

  app.get('/whoami', requireAuth, (_req, res) => {
    res.json(res.locals.auth);
  });
  app.get('/admin-only', requireAuth, requireAdmin, (_req, res) => {
    res.json(res.locals.auth);
  });

  app.use(errorHandler);
  return app;
}

function whoami(authorization?: string): Promise<Response> {
  const pending = request(buildApp()).get('/whoami');
  return authorization === undefined ? pending : pending.set('Authorization', authorization);
}

function expectUnauthorized(response: Response): void {
  expect(response.status).toBe(401);
  expect(response.body).toEqual({
    error: { code: 'UNAUTHORIZED', message: expect.any(String) },
  });
}

beforeEach(async () => {
  testClock.reset();
  await resetDb();
});

afterAll(async () => {
  testClock.reset();
  await prisma.$disconnect();
});

describe('requireAuth', () => {
  it('lets a valid token through and exposes the user id and role', async () => {
    const user = await createUser();

    const response = await whoami(bearer(user));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ userId: user.id, role: 'USER' });
  });

  it('accepts the token issued by login', async () => {
    const user = await createUser();
    const login = await request(buildTestApp())
      .post('/api/auth/login')
      .send({ email: user.email, password: DEFAULT_PASSWORD });

    const response = await whoami(`Bearer ${login.body.token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ userId: user.id, role: 'USER' });
  });

  it('rejects a request with no Authorization header with 401 UNAUTHORIZED', async () => {
    expectUnauthorized(await whoami());
  });

  it('rejects a header that is not a Bearer token', async () => {
    const user = await createUser();
    const token = tokenFor(user);

    expectUnauthorized(await whoami(token));
    expectUnauthorized(await whoami(`Token ${token}`));
    expectUnauthorized(await whoami('Bearer'));
    expectUnauthorized(await whoami(`Bearer ${token} extra`));
  });

  it('rejects a token that is not a JWT', async () => {
    expectUnauthorized(await whoami('Bearer not-a-jwt'));
  });

  it('rejects a token signed with a different secret', async () => {
    const user = await createUser();

    expectUnauthorized(await whoami(`Bearer ${tokenFor(user, { secret: 'some-other-secret' })}`));
  });

  it('rejects a token whose payload was changed after signing', async () => {
    const user = await createUser();
    const [header, , signature] = tokenFor(user).split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ sub: user.id, role: 'ADMIN' })).toString(
      'base64url',
    );

    expectUnauthorized(await whoami(`Bearer ${header}.${forgedPayload}.${signature}`));
  });

  it('rejects an unsigned token (alg none)', async () => {
    const user = await createUser();
    const unsigned = jwt.sign({ sub: user.id, role: 'ADMIN' }, '', { algorithm: 'none' });

    expectUnauthorized(await whoami(`Bearer ${unsigned}`));
  });

  it('accepts a token just before its 24 hours are up', async () => {
    const user = await createUser();
    const token = tokenFor(user, { issuedAt: TEST_NOW });

    testClock.advanceBy(24 * HOUR_IN_MS - SECOND_IN_MS);

    expect((await whoami(`Bearer ${token}`)).status).toBe(200);
  });

  it('rejects an expired token', async () => {
    const user = await createUser();
    const token = tokenFor(user, { issuedAt: TEST_NOW });

    testClock.advanceBy(24 * HOUR_IN_MS + SECOND_IN_MS);

    expectUnauthorized(await whoami(`Bearer ${token}`));
  });

  it('rejects a correctly signed token that lacks a user id or a known role', async () => {
    const noSubject = jwt.sign({ role: 'USER' }, TEST_JWT_SECRET);
    const unknownRole = jwt.sign({ sub: 'some-user-id', role: 'SUPERUSER' }, TEST_JWT_SECRET);

    expectUnauthorized(await whoami(`Bearer ${noSubject}`));
    expectUnauthorized(await whoami(`Bearer ${unknownRole}`));
  });

  it('does not run the route handler when the token is rejected', async () => {
    const handler = jest.fn();
    const app = express();
    app.get(
      '/whoami',
      createRequireAuth({ jwtSecret: TEST_JWT_SECRET, clock: testClock }),
      handler,
    );
    app.use(errorHandler);

    await request(app).get('/whoami').expect(401);

    expect(handler).not.toHaveBeenCalled();
  });
});

describe('requireAdmin', () => {
  it('[BR-9] rejects a USER token on an admin-only route with 403 FORBIDDEN', async () => {
    const user = await createUser();

    const response = await request(buildApp())
      .get('/admin-only')
      .set('Authorization', bearer(user));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: { code: 'FORBIDDEN', message: expect.any(String) },
    });
  });

  it('[BR-9] lets an ADMIN token through', async () => {
    const admin = await createAdmin();

    const response = await request(buildApp())
      .get('/admin-only')
      .set('Authorization', bearer(admin));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ userId: admin.id, role: 'ADMIN' });
  });

  it('answers 401, not 403, when there is no token at all', async () => {
    const response = await request(buildApp()).get('/admin-only');

    expectUnauthorized(response);
  });
});
