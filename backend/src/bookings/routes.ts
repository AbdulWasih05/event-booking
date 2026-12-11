import { Router, type RequestHandler } from 'express';
import { idParamsSchema } from '../shared/schemas';
import { validate } from '../shared/validate';
import { createBookingController } from './controller';
import { bookTicketsSchema } from './schemas';
import type { BookingService } from './service';

/**
 * Mounted at `/api`, because booking lives under `/events/:id/book` while the rest is under `/bookings`.
 * requireAuth is therefore on each route: a `router.use` here would guard every path under `/api`.
 */
export function createBookingRoutes(
  bookingService: BookingService,
  requireAuth: RequestHandler,
): Router {
  const controller = createBookingController(bookingService);
  const router = Router();

  router.post(
    '/events/:id/book',
    requireAuth,
    validate({ params: idParamsSchema, body: bookTicketsSchema }),
    controller.book,
  );
  router.get('/bookings/me', requireAuth, controller.listMine);
  router.post(
    '/bookings/:id/cancel',
    requireAuth,
    validate({ params: idParamsSchema }),
    controller.cancel,
  );

  return router;
}
