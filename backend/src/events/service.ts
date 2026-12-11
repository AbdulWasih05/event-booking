import type { Event, PrismaClient } from '@prisma/client';
import { ConflictError, invalidField, NotFoundError } from '../errors';
import type { Clock } from '../shared/clock';
import { isPrismaError, PRISMA_ERROR } from '../shared/prismaErrors';
import {
  MAX_SEATS,
  type CreateEventInput,
  type EventFilters,
  type UpdateEventInput,
} from './schemas';

export interface EventDeps {
  prisma: PrismaClient;
  clock: Clock;
}

export type EventService = ReturnType<typeof createEventService>;

function eventNotFound(): NotFoundError {
  return new NotFoundError('Event not found');
}

function includesIgnoringCase(haystack: string, needle: string): boolean {
  return haystack.toLocaleLowerCase().includes(needle.toLocaleLowerCase());
}

/** Turns the database's refusal of an event write into the API error it stands for. */
function toEventWriteError(error: unknown): unknown {
  if (isPrismaError(error, PRISMA_ERROR.uniqueConstraint)) {
    return new ConflictError('EVENT_CODE_TAKEN', 'Another event already uses this event code');
  }
  if (isPrismaError(error, PRISMA_ERROR.recordNotFound)) return eventNotFound();
  return error;
}

export function createEventService({ prisma, clock }: EventDeps) {
  function assertStartsInFuture(startsAt: Date): void {
    if (startsAt <= clock.now()) {
      throw invalidField('body.startsAt', 'startsAt must be in the future');
    }
  }

  /**
   * Creates an event. Throws ValidationError if startsAt is not in the future (BR-11)
   * and ConflictError EVENT_CODE_TAKEN if the code is in use (BR-1).
   */
  async function create(input: CreateEventInput): Promise<Event> {
    assertStartsInFuture(input.startsAt);
    const now = clock.now();

    try {
      // BR-1 rests on the unique index, not a check-then-insert: two simultaneous creates cannot both win.
      return await prisma.event.create({ data: { ...input, createdAt: now, updatedAt: now } });
    } catch (error) {
      throw toEventWriteError(error);
    }
  }

  /**
   * Upcoming events (startsAt after now) matching every given filter, soonest first (BR-12).
   * With no filters this is the plain event list.
   */
  async function search(filters: EventFilters = {}): Promise<Event[]> {
    const { name, venue, category, from, to, minPriceInPaise, maxPriceInPaise } = filters;

    const events = await prisma.event.findMany({
      where: {
        startsAt: { gt: clock.now(), gte: from, lte: to },
        category,
        ticketPriceInPaise: { gte: minPriceInPaise, lte: maxPriceInPaise },
      },
      orderBy: { startsAt: 'asc' },
    });

    // Name and venue are matched here, not with Prisma `contains`: SQLite's LIKE treats % and _ as
    // wildcards and ignores case for ASCII only. There is no pagination, so the upcoming events fit in memory.
    return events.filter(
      (event) =>
        (name === undefined || includesIgnoringCase(event.name, name)) &&
        (venue === undefined || includesIgnoringCase(event.venue, venue)),
    );
  }

  /**
   * Changes the given fields of an event. seatsAvailable is never among them (BR-14).
   * Throws NotFoundError, ValidationError for a startsAt that is not in the future (BR-11),
   * or ConflictError EVENT_CODE_TAKEN (BR-1).
   */
  async function update(id: string, changes: UpdateEventInput): Promise<Event> {
    if (changes.startsAt) assertStartsInFuture(changes.startsAt);

    try {
      return await prisma.event.update({
        where: { id },
        data: { ...changes, updatedAt: clock.now() },
      });
    } catch (error) {
      throw toEventWriteError(error);
    }
  }

  /**
   * Deletes an event together with its cancelled bookings.
   * Throws NotFoundError, or ConflictError EVENT_HAS_BOOKINGS if it has a confirmed booking (BR-13).
   */
  async function remove(id: string): Promise<void> {
    try {
      // No count-then-delete: once the cancelled bookings are gone, any booking left is confirmed and
      // its foreign key refuses the event delete. The transaction then rolls back, so nothing is lost,
      // and a booking made at the same moment cannot slip past the check.
      await prisma.$transaction([
        prisma.booking.deleteMany({ where: { eventId: id, status: 'cancelled' } }),
        prisma.event.delete({ where: { id } }),
      ]);
    } catch (error) {
      if (isPrismaError(error, PRISMA_ERROR.foreignKeyConstraint)) {
        throw new ConflictError(
          'EVENT_HAS_BOOKINGS',
          'An event with confirmed bookings cannot be deleted',
        );
      }
      throw toEventWriteError(error);
    }
  }

  /**
   * Adds seats to an event in one atomic increment, so simultaneous calls all count.
   * Throws NotFoundError, or ValidationError if the event would go past MAX_SEATS.
   */
  async function addSeats(id: string, seats: number): Promise<Event> {
    const { count } = await prisma.event.updateMany({
      where: { id, seatsAvailable: { lte: MAX_SEATS - seats } },
      data: { seatsAvailable: { increment: seats }, updatedAt: clock.now() },
    });

    const event = await prisma.event.findUnique({ where: { id } });
    if (!event) throw eventNotFound();
    if (count === 0) {
      throw invalidField('body.seats', `An event can have at most ${MAX_SEATS} seats`);
    }
    return event;
  }

  return { create, search, update, remove, addSeats };
}
