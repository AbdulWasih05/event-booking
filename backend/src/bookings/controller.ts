import type { RequestHandler, Response } from 'express';
import type { AuthUser } from '../auth/tokens';
import type { IdParams } from '../shared/schemas';
import { validated } from '../shared/validate';
import type { BookTicketsInput } from './schemas';
import type { BookingService } from './service';

/** The caller's id, put in `res.locals.auth` by requireAuth. */
function callerId(res: Response): string {
  return (res.locals.auth as AuthUser).userId;
}

export function createBookingController(bookingService: BookingService) {
  const book: RequestHandler = async (_req, res) => {
    const { params, body } = validated<{ params: IdParams; body: BookTicketsInput }>(res);
    res.status(201).json(await bookingService.book(callerId(res), params.id, body.tickets));
  };

  const listMine: RequestHandler = async (_req, res) => {
    res.json(await bookingService.listForUser(callerId(res)));
  };

  const cancel: RequestHandler = async (_req, res) => {
    const { params } = validated<{ params: IdParams }>(res);
    res.json(await bookingService.cancel(callerId(res), params.id));
  };

  return { book, listMine, cancel };
}
