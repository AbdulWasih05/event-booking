import { apiRequest } from './client';
import type { Category, Event } from './types';

/** Body of POST /events. `startsAt` is an ISO 8601 instant with a timezone, in the future. */
export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  ticketPriceInPaise: number;
  seatsAvailable: number;
}

/** Body of PUT /events/:id: any of the fields except seats, which only grow through add-seats (BR-14). */
export type UpdateEventInput = Partial<Omit<CreateEventInput, 'seatsAvailable'>>;

/** Query of GET /events/search. All optional, combined with AND. */
export interface EventFilters {
  name?: string;
  venue?: string;
  category?: Category;
  /** ISO date (`2027-01-31`, the whole UTC day) or ISO instant with a timezone. */
  from?: string;
  to?: string;
  minPriceInPaise?: number;
  maxPriceInPaise?: number;
}

/** GET /events: upcoming events, soonest first (BR-12). */
export function listEvents(): Promise<Event[]> {
  return apiRequest('/events');
}

/** GET /events/search: upcoming events matching every given filter. */
export function searchEvents(filters: EventFilters): Promise<Event[]> {
  return apiRequest('/events/search', { query: { ...filters } });
}

/** POST /events (admin). Rejects with EVENT_CODE_TAKEN (BR-1) or VALIDATION_ERROR (BR-11). */
export function createEvent(input: CreateEventInput): Promise<Event> {
  return apiRequest('/events', { method: 'POST', body: input });
}

/** PUT /events/:id (admin): changes only the given fields. */
export function updateEvent(id: string, changes: UpdateEventInput): Promise<Event> {
  return apiRequest(`/events/${id}`, { method: 'PUT', body: changes });
}

/** DELETE /events/:id (admin). Rejects with EVENT_HAS_BOOKINGS (BR-13). */
export function deleteEvent(id: string): Promise<void> {
  return apiRequest(`/events/${id}`, { method: 'DELETE' });
}

/** POST /events/:id/add-seats (admin): adds `seats` (a whole number >= 1, BR-10) to the event. */
export function addSeats(id: string, seats: number): Promise<Event> {
  return apiRequest(`/events/${id}/add-seats`, { method: 'POST', body: { seats } });
}
