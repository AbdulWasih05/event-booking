import bcrypt from 'bcrypt';
import request, { type Response } from 'supertest';
import { buildTestApp, TEST_NOW } from './helpers/app';
import { verifyTestToken } from './helpers/auth';
import { prisma, resetDb } from './helpers/db';

const validBody = { name: 'Asha Rao', email: 'asha@example.com', password: 'sup3r-secret' };

function register(body: unknown): Promise<Response> {
  return request(buildTestApp())
    .post('/api/auth/register')
    .send(body as object);
}

function expectValidationError(response: Response, path: string): void {
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe('VALIDATION_ERROR');
  const paths = response.body.error.details.map((detail: { path: string }) => detail.path);
  expect(paths).toContain(path);
}

beforeEach(resetDb);

afterAll(() => prisma.$disconnect());

describe('POST /api/auth/register', () => {
  it('creates the user and responds 201 with the user and a token', async () => {
    const response = await register(validBody);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: {
        id: expect.any(String),
        name: 'Asha Rao',
        email: 'asha@example.com',
        role: 'USER',
        createdAt: TEST_NOW.toISOString(),
      },
      token: expect.any(String),
    });
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: 'asha@example.com' } });
    expect(stored.id).toBe(response.body.user.id);
    expect(stored.role).toBe('USER');
  });

  it('stores a bcrypt hash of the password, never the password itself', async () => {
    await register(validBody);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email: validBody.email } });
    expect(stored.passwordHash).not.toContain(validBody.password);
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(await bcrypt.compare(validBody.password, stored.passwordHash)).toBe(true);
  });

  it('never returns the password or its hash', async () => {
    const response = await register(validBody);

    expect(response.status).toBe(201);
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(response.body.user).not.toHaveProperty('password');
    expect(JSON.stringify(response.body)).not.toContain(validBody.password);
  });

  it('returns a token carrying the new user id and role, valid for 24 hours', async () => {
    const response = await register(validBody);

    const claims = verifyTestToken(response.body.token);
    expect(claims.sub).toBe(response.body.user.id);
    expect(claims.role).toBe('USER');
    expect(claims.iat).toBe(TEST_NOW.getTime() / 1000);
    expect(claims.exp - claims.iat).toBe(24 * 60 * 60);
  });

  it('stores and returns the email lowercased and trimmed', async () => {
    const response = await register({ ...validBody, email: '  Asha.Rao@Example.COM ' });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe('asha.rao@example.com');
    expect(await prisma.user.count({ where: { email: 'asha.rao@example.com' } })).toBe(1);
  });

  it('rejects an email that is already registered with 409 EMAIL_TAKEN', async () => {
    await register(validBody);

    const response = await register({ ...validBody, name: 'Someone Else' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: { code: 'EMAIL_TAKEN', message: expect.any(String) },
    });
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects the same email in a different case with 409 EMAIL_TAKEN', async () => {
    await register(validBody);

    const response = await register({ ...validBody, email: 'ASHA@Example.com' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
    expect(await prisma.user.count()).toBe(1);
  });

  it('rejects a role field as unknown, so nobody can register as ADMIN', async () => {
    const response = await register({ ...validBody, role: 'ADMIN' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      { path: 'body', message: expect.stringContaining('role') },
    ]);
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects a password shorter than 8 characters', async () => {
    const response = await register({ ...validBody, password: '7chars!' });

    expectValidationError(response, 'body.password');
    expect(await prisma.user.count()).toBe(0);
  });

  it('accepts a password of exactly 8 characters', async () => {
    const response = await register({ ...validBody, password: '8chars!!' });

    expect(response.status).toBe(201);
  });

  it('rejects a password longer than 72 bytes even when it is under 72 characters', async () => {
    // 37 two-byte characters: 37 characters, 74 bytes. bcrypt would silently drop the last one.
    const password = 'é'.repeat(37);
    expect(password.length).toBeLessThan(72);
    expect(Buffer.byteLength(password, 'utf8')).toBe(74);

    const response = await register({ ...validBody, password });

    expectValidationError(response, 'body.password');
    expect(await prisma.user.count()).toBe(0);
  });

  it('accepts a password of exactly 72 bytes', async () => {
    const password = 'é'.repeat(36);
    expect(Buffer.byteLength(password, 'utf8')).toBe(72);

    const response = await register({ ...validBody, password });

    expect(response.status).toBe(201);
  });

  it('rejects a single-byte password of 73 characters', async () => {
    const response = await register({ ...validBody, password: 'a'.repeat(73) });

    expectValidationError(response, 'body.password');
  });

  it('rejects a name longer than 100 characters', async () => {
    const response = await register({ ...validBody, name: 'a'.repeat(101) });

    expectValidationError(response, 'body.name');
    expect(await prisma.user.count()).toBe(0);
  });

  it('accepts a name of exactly 100 characters', async () => {
    const response = await register({ ...validBody, name: 'a'.repeat(100) });

    expect(response.status).toBe(201);
  });

  it('rejects an email that is not an email address', async () => {
    const response = await register({ ...validBody, email: 'asha-at-example.com' });

    expectValidationError(response, 'body.email');
  });

  it('rejects a blank name', async () => {
    const response = await register({ ...validBody, name: '   ' });

    expectValidationError(response, 'body.name');
  });

  it('reports every missing field when the body is empty', async () => {
    const response = await register({});

    expect(response.status).toBe(400);
    const paths = response.body.error.details.map((detail: { path: string }) => detail.path);
    expect(paths.sort()).toEqual(['body.email', 'body.name', 'body.password']);
  });

  it('rejects a non-string password without creating a user', async () => {
    const response = await register({ ...validBody, password: 12345678 });

    expectValidationError(response, 'body.password');
    expect(await prisma.user.count()).toBe(0);
  });
});
