import { Router, type RequestHandler } from 'express';
import { requireAdmin } from '../auth/middleware';
import { idParamsSchema } from '../shared/schemas';
import { validate } from '../shared/validate';
import { createEventController } from './controller';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsSchema,
  updateEventSchema,
} from './schemas';
import type { EventService } from './service';

export function createEventRoutes(eventService: EventService, requireAuth: RequestHandler): Router {
  const controller = createEventController(eventService);
  const params = idParamsSchema;
  const router = Router();

  router.use(requireAuth);

  router.get('/', controller.list);
  router.get('/search', validate({ query: searchEventsSchema }), controller.search);

  // Admin only. requireAdmin runs before validation, so a USER learns nothing about the input rules.
  router.post('/', requireAdmin, validate({ body: createEventSchema }), controller.create);
  router.put(
    '/:id',
    requireAdmin,
    validate({ params, body: updateEventSchema }),
    controller.update,
  );
  router.delete('/:id', requireAdmin, validate({ params }), controller.remove);
  router.post(
    '/:id/add-seats',
    requireAdmin,
    validate({ params, body: addSeatsSchema }),
    controller.addSeats,
  );

  return router;
}
