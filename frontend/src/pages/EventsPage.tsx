import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toFieldErrors, toUserMessage } from '../api/errors';
import { listEvents, searchEvents, type EventFilters } from '../api/events';
import type { Event } from '../api/types';
import { BookingDialog } from '../components/BookingDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { EventCard } from '../components/EventCard';
import { EventFilterPanel } from '../components/EventFilterPanel';
import { EventsHero } from '../components/EventsHero';
import { LoadingState } from '../components/LoadingState';
import { fromServerFilterErrors } from '../lib/eventFilters';
import { EVENTS_QUERY_KEY } from '../lib/queryKeys';
import { useNow } from '../lib/useNow';

interface EventsPageProps {
  /** The current time, for "has this event started?". Tests pass it in. */
  now?: Date;
}

export function EventsPage({ now: nowOverride }: EventsPageProps) {
  const { now } = useNow(nowOverride);
  const [filters, setFilters] = useState<EventFilters>({});
  const [eventBeingBooked, setEventBeingBooked] = useState<Event>();
  const isFiltered = Object.keys(filters).length > 0;

  const events = useQuery({
    queryKey: [...EVENTS_QUERY_KEY, filters],
    queryFn: () => (isFiltered ? searchEvents(filters) : listEvents()),
    // Each set of filters is its own cache entry. Without this the first search for a set would
    // swap the grid for the skeleton and back: a flash and a jump. The last results stay instead.
    placeholderData: keepPreviousData,
  });

  const filterErrors = fromServerFilterErrors(toFieldErrors(events.error));
  const hasFilterErrors = Object.keys(filterErrors).length > 0;

  // The dialog follows the list, so a refresh after a failed booking shows the current seat count.
  // An event that has left the list (it started) keeps the details the dialog was opened with.
  const bookingEvent =
    eventBeingBooked &&
    (events.data?.find((event) => event.id === eventBeingBooked.id) ?? eventBeingBooked);

  function renderResults() {
    if (events.isPending) {
      return <LoadingState label="Loading events" shape="cards" />;
    }
    if (events.isError && hasFilterErrors) {
      return (
        <ErrorState
          title="Check your filters"
          message="Some of the filters are not valid. Fix the ones marked above and search again."
        />
      );
    }
    if (events.isError) {
      return (
        <ErrorState
          title="Could not load the events"
          message={toUserMessage(events.error)}
          onRetry={() => void events.refetch()}
        />
      );
    }
    if (events.data.length === 0) {
      return isFiltered ? (
        <EmptyState
          title="No events match your filters"
          description="Try a wider date or price range, or clear the filters to see everything."
        />
      ) : (
        <EmptyState
          title="No upcoming events"
          description="Nothing is scheduled right now. Check back soon."
        />
      );
    }
    return (
      // While these are the last search's results they are dimmed and cannot be clicked, so nobody
      // books from a list that is about to change.
      <ul
        className={`grid gap-4 transition-opacity duration-150 md:grid-cols-2 ${
          events.isPlaceholderData ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        {events.data.map((event) => (
          <li key={event.id} className="min-w-0">
            <EventCard event={event} now={now} onBook={setEventBeingBooked} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <EventsHero events={events.data} />

      <div>
        <EventFilterPanel onApply={setFilters} serverErrors={filterErrors} />
      </div>

      <section aria-label="Events" aria-busy={events.isFetching} className="mt-6">
        {renderResults()}
      </section>

      {bookingEvent && (
        <BookingDialog event={bookingEvent} onClose={() => setEventBeingBooked(undefined)} />
      )}
    </>
  );
}
