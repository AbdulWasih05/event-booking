/** Shapes of the backend's JSON. Dates arrive as ISO 8601 strings in UTC; money is integer paise. */

export type Role = 'USER' | 'ADMIN';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

export type Category = (typeof CATEGORIES)[number];

export type BookingStatus = 'confirmed' | 'cancelled';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface Event {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  ticketPriceInPaise: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  /** The price at booking time x tickets. Stored by the server, never recalculated here. */
  totalPriceInPaise: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

/** The part of an event that `GET /bookings/me` includes with each booking. */
export type EventSummary = Pick<
  Event,
  'id' | 'eventCode' | 'name' | 'venue' | 'category' | 'startsAt'
>;

export interface BookingWithEvent extends Booking {
  event: EventSummary;
}
