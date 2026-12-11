import type { Booking, PrismaClient } from '@prisma/client';
import {
  ConflictError,
  ForbiddenError,
  invalidField,
  NotFoundError,
  UnauthorizedError,
} from '../errors';
import type { Clock } from '../shared/clock';
import { isPrismaError, PRISMA_ERROR } from '../shared/prismaErrors';
import { MAX_INT32 } from '../shared/schemas';

export interface BookingDeps {
  prisma: PrismaClient;
  clock: Clock;
}

export type BookingService = ReturnType<typeof createBookingService>;

const EVENT_SUMMARY = {
  id: true,
  eventCode: true,
  name: true,
  venue: true,
  category: true,
  startsAt: true,
} as const;

function eventAlreadyStarted(message: string): ConflictError {
  return new ConflictError('EVENT_ALREADY_STARTED', message);
}

function alreadyCancelled(): ConflictError {
  return new ConflictError('BOOKING_ALREADY_CANCELLED', 'This booking is already cancelled');
}

export function createBookingService({ prisma, clock }: BookingDeps) {
  /**
   * Books tickets for an event and takes them off its seats, in one transaction.
   * Throws NotFoundError, ConflictError EVENT_ALREADY_STARTED (BR-4) or INSUFFICIENT_SEATS (BR-3),
   * ValidationError if the total would not fit the price column, or UnauthorizedError if the
   * token's user no longer exists.
   */
  async function book(userId: string, eventId: string, tickets: number): Promise<Booking> {
    try {
      return await bookInTransaction(userId, eventId, tickets);
    } catch (error) {
      // The event is known to exist by the time the booking is inserted, so the only foreign key
      // left to fail is the user's: a still-valid token for a deleted account. No lookup per request.
      if (isPrismaError(error, PRISMA_ERROR.foreignKeyConstraint)) {
        throw new UnauthorizedError('Authentication required');
      }
      throw error;
    }
  }

  function bookInTransaction(userId: string, eventId: string, tickets: number): Promise<Booking> {
    const now = clock.now();

    return prisma.$transaction(async (tx) => {
      // BR-3, BR-4: the check and the decrement are one statement, so two requests cannot both take
      // the last seats. It is also the transaction's first statement: SQLite takes its write lock here,
      // which makes the event read below see the price this booking is really made at.
      const { count } = await tx.event.updateMany({
        where: { id: eventId, startsAt: { gt: now }, seatsAvailable: { gte: tickets } },
        data: { seatsAvailable: { decrement: tickets }, updatedAt: now },
      });

      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) throw new NotFoundError('Event not found');
      if (count === 0) {
        if (event.startsAt <= now) {
          throw eventAlreadyStarted('This event has already started and cannot be booked');
        }
        throw new ConflictError(
          'INSUFFICIENT_SEATS',
          'Not enough seats available for this booking',
        );
      }

      // BR-5, D8: the price is copied now and never recalculated.
      const totalPriceInPaise = event.ticketPriceInPaise * tickets;
      if (totalPriceInPaise > MAX_INT32) {
        // Throwing rolls the decrement back.
        throw invalidField('body.tickets', 'The total price of this booking is too large');
      }

      return tx.booking.create({
        data: { userId, eventId, tickets, totalPriceInPaise, bookedAt: now, status: 'confirmed' },
      });
    });
  }

  /** The user's bookings, confirmed and cancelled, newest first, each with a summary of its event. */
  function listForUser(userId: string) {
    return prisma.booking.findMany({
      where: { userId },
      orderBy: { bookedAt: 'desc' },
      include: { event: { select: EVENT_SUMMARY } },
    });
  }

  /**
   * Cancels the user's own booking and returns its tickets to the event, in one transaction (BR-8).
   * Throws NotFoundError, ForbiddenError if the booking is someone else's (BR-6), or ConflictError
   * BOOKING_ALREADY_CANCELLED (BR-8) or EVENT_ALREADY_STARTED (BR-7).
   */
  async function cancel(userId: string, bookingId: string): Promise<Booking> {
    const now = clock.now();
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { event: { select: { startsAt: true } } },
    });

    if (!booking) throw new NotFoundError('Booking not found');
    if (booking.userId !== userId) {
      throw new ForbiddenError('Only the user who made a booking can cancel it');
    }
    if (booking.status === 'cancelled') throw alreadyCancelled();
    if (booking.event.startsAt <= now) {
      throw eventAlreadyStarted(
        'This event has already started, so the booking cannot be cancelled',
      );
    }

    return prisma.$transaction(async (tx) => {
      // The status read above may be stale by now. Flipping it only while it is still confirmed lets
      // exactly one of two simultaneous cancels through, so the seats go back once.
      const { count } = await tx.booking.updateMany({
        where: { id: bookingId, status: 'confirmed' },
        data: { status: 'cancelled', cancelledAt: now },
      });
      if (count === 0) throw alreadyCancelled();

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets }, updatedAt: now },
      });
      return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
    });
  }

  return { book, listForUser, cancel };
}
