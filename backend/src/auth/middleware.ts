import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors';
import { verifyToken, type AuthUser, type TokenDeps } from './tokens';

const BEARER_HEADER = /^Bearer (\S+)$/;

/**
 * Builds the middleware that requires `Authorization: Bearer <jwt>`.
 * On success the caller is in `res.locals.auth` as `{ userId, role }`; anything else is 401 UNAUTHORIZED.
 */
export function createRequireAuth(deps: TokenDeps): RequestHandler {
  return (req, res, next) => {
    const token = BEARER_HEADER.exec(req.headers.authorization ?? '')?.[1];
    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    res.locals.auth = verifyToken(token, deps);
    next();
  };
}

/** Lets only admins through. Mount it after requireAuth, which it relies on for `res.locals.auth`. */
export const requireAdmin: RequestHandler = (_req, res, next) => {
  const auth = res.locals.auth as AuthUser | undefined;
  if (auth?.role !== 'ADMIN') {
    throw new ForbiddenError('Admin access required');
  }
  next();
};
