import type { PrismaClient } from '@prisma/client';
import express, { type Express } from 'express';
import { createRequireAuth } from './auth/middleware';
import { createAuthRoutes } from './auth/routes';
import { createAuthService } from './auth/service';
import { createBookingRoutes } from './bookings/routes';
import { createBookingService } from './bookings/service';
import { errorHandler, NotFoundError } from './errors';
import { createEventRoutes } from './events/routes';
import { createEventService } from './events/service';
import type { Clock } from './shared/clock';

export interface AppDeps {
  prisma: PrismaClient;
  clock: Clock;
  jwtSecret: string;
}

/** Builds the Express app without listening, so tests can drive it with Supertest. */
export function createApp(deps: AppDeps): Express {
  const requireAuth = createRequireAuth(deps);
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRoutes(createAuthService(deps)));
  // Before the events routes, which would otherwise authenticate `/events/:id/book` a second time.
  app.use('/api', createBookingRoutes(createBookingService(deps), requireAuth));
  app.use('/api/events', createEventRoutes(createEventService(deps), requireAuth));

  // Anything no route claimed. Must stay after every route and before the error handler.
  app.use((req) => {
    throw new NotFoundError(`Route ${req.method} ${req.path} not found`);
  });

  app.use(errorHandler);

  return app;
}
