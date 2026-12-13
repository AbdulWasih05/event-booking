import { apiRequest } from './client';
import type { Booking, BookingWithEvent } from './types';

/** POST /events/:id/book. Rejects with INSUFFICIENT_SEATS (BR-3) or EVENT_ALREADY_STARTED (BR-4). */
export function bookTickets(eventId: string, tickets: number): Promise<Booking> {
  return apiRequest(`/events/${eventId}/book`, { method: 'POST', body: { tickets } });
}

/** GET /bookings/me: the caller's bookings, newest first, each with a summary of its event. */
export function listMyBookings(): Promise<BookingWithEvent[]> {
  return apiRequest('/bookings/me');
}

/** POST /bookings/:id/cancel. Rejects with BOOKING_ALREADY_CANCELLED (BR-8) or EVENT_ALREADY_STARTED (BR-7). */
export function cancelBooking(id: string): Promise<Booking> {
  return apiRequest(`/bookings/${id}/cancel`, { method: 'POST' });
}
