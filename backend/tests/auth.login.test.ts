import request, { type Response } from 'supertest';
import { buildTestApp, TEST_NOW } from './helpers/app';
import { createAdmin, createUser, DEFAULT_PASSWORD, verifyTestToken } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';

function login(body: unknown): Promise<Response> {
  return request(buildTestApp())
    .post('/api/auth/login')
    .send(body as object);
}

beforeEach(resetDb);

afterAll(() => prisma.$disconnect());

describe('POST /api/auth/login', () => {
  it('responds 200 with the user and a token for the right email and password', async () => {
    const user = await createUser({ name: 'Asha Rao', email: 'asha@example.com' });

    const response = await login({ email: 'asha@example.com', password: DEFAULT_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        id: user.id,
        name: 'Asha Rao',
        email: 'asha@example.com',
        role: 'USER',
        createdAt: user.createdAt.toISOString(),
      },
      token: expect.any(String),
    });
  });

  it('never returns the password hash', async () => {
    const user = await createUser();

    const response = await login({ email: user.email, password: DEFAULT_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(response.body)).not.toContain(user.passwordHash);
  });

  it('returns a token signed with the configured secret, carrying user id and role, valid for 24 hours', async () => {
    const user = await createUser();

    const response = await login({ email: user.email, password: DEFAULT_PASSWORD });

    const claims = verifyTestToken(response.body.token);
    expect(claims.sub).toBe(user.id);
    expect(claims.role).toBe('USER');
    expect(claims.iat).toBe(TEST_NOW.getTime() / 1000);
    expect(claims.exp - claims.iat).toBe(24 * 60 * 60);
  });

  it('puts the ADMIN role in the token of an admin', async () => {
    const admin = await createAdmin();

    const response = await login({ email: admin.email, password: DEFAULT_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('ADMIN');
    expect(verifyTestToken(response.body.token).role).toBe('ADMIN');
  });

  it('matches the email whatever its case', async () => {
    await createUser({ email: 'asha@example.com' });

    const response = await login({ email: 'Asha@Example.COM', password: DEFAULT_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe('asha@example.com');
  });

  it('rejects a wrong password with 401 INVALID_CREDENTIALS and no token', async () => {
    const user = await createUser();

    const response = await login({ email: user.email, password: 'not-the-password' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: expect.any(String) },
    });
  });

  it('rejects an unknown email with 401 INVALID_CREDENTIALS and no token', async () => {
    const response = await login({ email: 'nobody@example.com', password: DEFAULT_PASSWORD });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: expect.any(String) },
    });
  });

  it('gives an identical response for an unknown email and a wrong password', async () => {
    const user = await createUser();

    const wrongPassword = await login({ email: user.email, password: 'not-the-password' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: DEFAULT_PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
  });

  it('rejects a missing password with 400 VALIDATION_ERROR', async () => {
    const user = await createUser();

    const response = await login({ email: user.email });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { path: 'body.password', message: expect.any(String) },
    ]);
  });

  it('rejects a missing email with 400 VALIDATION_ERROR', async () => {
    const response = await login({ password: DEFAULT_PASSWORD });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { path: 'body.email', message: expect.any(String) },
    ]);
  });

  it('rejects unknown fields', async () => {
    const user = await createUser();

    const response = await login({ email: user.email, password: DEFAULT_PASSWORD, role: 'ADMIN' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
