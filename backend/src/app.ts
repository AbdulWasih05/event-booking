import type { PrismaClient } from '@prisma/client';
import express, { type Express } from 'express';
import { createAuthRoutes } from './auth/routes';
import { createAuthService } from './auth/service';
import { errorHandler, NotFoundError } from './errors';
import type { Clock } from './shared/clock';

export interface AppDeps {
  prisma: PrismaClient;
  clock: Clock;
  jwtSecret: string;
}

/** Builds the Express app without listening, so tests can drive it with Supertest. */
export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRoutes(createAuthService(deps)));

  // Anything no route claimed. Must stay after every route and before the error handler.
  app.use((req) => {
    throw new NotFoundError(`Route ${req.method} ${req.path} not found`);
  });

  app.use(errorHandler);

  return app;
}
