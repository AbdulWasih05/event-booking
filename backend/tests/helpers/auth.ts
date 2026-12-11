import type { User } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { TEST_JWT_SECRET, testClock } from './app';
import { prisma } from './db';

export const DEFAULT_PASSWORD = 'correct-horse-battery';

const DAY_IN_SECONDS = 24 * 60 * 60;
// The lowest cost bcrypt allows: these hashes only need to be valid, not strong.
const TEST_BCRYPT_COST = 4;

let userCount = 0;

interface UserOverrides {
  name?: string;
  email?: string;
  password?: string;
  role?: 'USER' | 'ADMIN';
}

/** Inserts a user straight into the DB. The plain password is `DEFAULT_PASSWORD` unless overridden. */
export async function createUser(overrides: UserOverrides = {}): Promise<User> {
  userCount += 1;
  const { password = DEFAULT_PASSWORD, ...fields } = overrides;

  return prisma.user.create({
    data: {
      name: `Test User ${userCount}`,
      email: `user${userCount}@example.com`,
      role: 'USER',
      createdAt: testClock.now(),
      ...fields,
      passwordHash: await bcrypt.hash(password, TEST_BCRYPT_COST),
    },
  });
}

export function createAdmin(overrides: Omit<UserOverrides, 'role'> = {}): Promise<User> {
  return createUser({ ...overrides, role: 'ADMIN' });
}

interface TokenOptions {
  secret?: string;
  issuedAt?: Date;
}

/**
 * Signs a token the way the API is specified to: user id in `sub`, plus `role`, valid for 24 hours.
 * Built with jsonwebtoken directly, not the production signer, so the tests pin the token contract.
 */
export function tokenFor(user: Pick<User, 'id' | 'role'>, options: TokenOptions = {}): string {
  const { secret = TEST_JWT_SECRET, issuedAt = testClock.now() } = options;
  const issuedAtSeconds = Math.floor(issuedAt.getTime() / 1000);

  return jwt.sign(
    { sub: user.id, role: user.role, iat: issuedAtSeconds, exp: issuedAtSeconds + DAY_IN_SECONDS },
    secret,
  );
}

/** The header value for an authenticated request: `.set('Authorization', bearer(user))`. */
export function bearer(user: Pick<User, 'id' | 'role'>): string {
  return `Bearer ${tokenFor(user)}`;
}

interface TokenClaims {
  sub: string;
  role: string;
  iat: number;
  exp: number;
}

/** Checks the signature against the test secret (at the test clock's time) and returns the claims. */
export function verifyTestToken(token: string): TokenClaims {
  const clockTimestamp = Math.floor(testClock.now().getTime() / 1000);
  return jwt.verify(token, TEST_JWT_SECRET, { clockTimestamp }) as unknown as TokenClaims;
}
