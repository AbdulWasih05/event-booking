import type { BookingWithEvent, Event, User } from '../api/types';

export const demoUser: User = {
  id: '6f1c2b0e-8a1d-4c59-9d3e-2f0b7a1c4d11',
  name: 'Demo User',
  email: 'user@example.com',
  role: 'USER',
  createdAt: '2026-12-01T10:00:00.000Z',
};

export const adminUser: User = {
  id: 'a3d9e7c4-5b2f-4e18-8c6a-9b1d0e2f3a22',
  name: 'Demo Admin',
  email: 'admin@example.com',
  role: 'ADMIN',
  createdAt: '2026-12-01T10:00:00.000Z',
};

/** The "now" that component tests pass in, so nothing depends on the real clock. */
export const NOW = new Date('2026-12-12T10:00:00.000Z');

/** A bookable concert five weeks after NOW. Override only what the test is about. */
export function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 'evt-1',
    eventCode: 'CONC-2027-01',
    name: 'Indie Night',
    venue: 'Blue Frog, Mumbai',
    category: 'concert',
    startsAt: '2027-01-16T14:00:00.000Z',
    ticketPriceInPaise: 149900,
    seatsAvailable: 120,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

/** A confirmed booking of two tickets for the event of `makeEvent`. */
export function makeBooking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 'bkg-1',
    userId: demoUser.id,
    eventId: 'evt-1',
    tickets: 2,
    totalPriceInPaise: 299800,
    bookedAt: '2026-12-10T09:30:00.000Z',
    status: 'confirmed',
    cancelledAt: null,
    event: {
      id: 'evt-1',
      eventCode: 'CONC-2027-01',
      name: 'Indie Night',
      venue: 'Blue Frog, Mumbai',
      category: 'concert',
      startsAt: '2027-01-16T14:00:00.000Z',
    },
    ...overrides,
  };
}
