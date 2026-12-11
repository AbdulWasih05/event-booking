import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { UnauthorizedError } from '../errors';
import type { Clock } from '../shared/clock';
import { ROLES, type Role } from './schemas';

const TOKEN_LIFETIME_IN_SECONDS = 24 * 60 * 60;
const ALGORITHM = 'HS256';

export interface TokenDeps {
  jwtSecret: string;
  clock: Clock;
}

/** Who a verified token belongs to. requireAuth puts this in `res.locals.auth`. */
export interface AuthUser {
  userId: string;
  role: Role;
}

const claimsSchema = z.object({ sub: z.string().min(1), role: z.enum(ROLES) });

function nowInSeconds(clock: Clock): number {
  return Math.floor(clock.now().getTime() / 1000);
}

/** Signs a 24-hour token carrying the user id (`sub`) and role. Times come from the injected clock. */
export function signToken({ userId, role }: AuthUser, { jwtSecret, clock }: TokenDeps): string {
  const issuedAt = nowInSeconds(clock);
  return jwt.sign(
    { sub: userId, role, iat: issuedAt, exp: issuedAt + TOKEN_LIFETIME_IN_SECONDS },
    jwtSecret,
    { algorithm: ALGORITHM },
  );
}

/** Returns who the token belongs to, or throws UnauthorizedError if it is forged, expired or malformed. */
export function verifyToken(token: string, { jwtSecret, clock }: TokenDeps): AuthUser {
  try {
    const payload = jwt.verify(token, jwtSecret, {
      algorithms: [ALGORITHM],
      clockTimestamp: nowInSeconds(clock),
    });
    const { sub, role } = claimsSchema.parse(payload);
    return { userId: sub, role };
  } catch {
    // One answer for every failure, so the response does not say what was wrong with the token.
    throw new UnauthorizedError('Invalid or expired token');
  }
}
