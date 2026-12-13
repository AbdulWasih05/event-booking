import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelBooking, listMyBookings } from '../api/bookings';
import { toUserMessage } from '../api/errors';
import type { BookingWithEvent } from '../api/types';
import { BookingCard } from '../components/BookingCard';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { PageHeader } from '../components/PageHeader';
import { useToast } from '../components/Toast';
import { BOOKINGS_QUERY_KEY, EVENTS_QUERY_KEY } from '../lib/queryKeys';
import { useNow } from '../lib/useNow';

interface MyBookingsPageProps {
  /** The current time, for "has this event started?". Tests pass it in. */
  now?: Date;
}

export function MyBookingsPage({ now: nowOverride }: MyBookingsPageProps) {
  const { now, refreshNow } = useNow(nowOverride);
  const toast = useToast();
  const queryClient = useQueryClient();
  const [bookingToCancel, setBookingToCancel] = useState<BookingWithEvent>();

  const bookings = useQuery({ queryKey: BOOKINGS_QUERY_KEY, queryFn: listMyBookings });

  const cancellation = useMutation({
    mutationFn: (booking: BookingWithEvent) => cancelBooking(booking.id),
    onSuccess: () => toast.success('Booking cancelled.'),
    // For example it was cancelled in another tab, or the event has started since the page loaded.
    onError: (error) => {
      toast.error(toUserMessage(error));
      // If the event has started, the clock on screen is behind: stop offering Cancel right away.
      refreshNow();
    },
    // Either way the list on screen is out of date, and a cancel returns seats to the event.
    onSettled: () => {
      setBookingToCancel(undefined);
      void queryClient.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
    },
  });

  function closeConfirmation() {
    if (!cancellation.isPending) setBookingToCancel(undefined);
  }

  function renderBookings() {
    if (bookings.isPending) {
      return <LoadingState label="Loading your bookings" shape="rows" />;
    }
    if (bookings.isError) {
      return (
        <ErrorState
          title="Could not load your bookings"
          message={toUserMessage(bookings.error)}
          onRetry={() => void bookings.refetch()}
        />
      );
    }
    if (bookings.data.length === 0) {
      return (
        <EmptyState
          title="No bookings yet"
          description="When you book tickets for an event, they will show up here."
          action={
            <Link
              to="/"
              className="inline-flex min-h-10 items-center text-sm font-medium text-accent underline decoration-1 underline-offset-[3px] hover:decoration-2"
            >
              Browse events
            </Link>
          }
        />
      );
    }
    return (
      <ul className="divide-y divide-rule-strong overflow-hidden rounded-card border border-rule-strong bg-paper">
        {bookings.data.map((booking) => (
          <li key={booking.id} className="min-w-0">
            <BookingCard booking={booking} now={now} onCancel={setBookingToCancel} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <PageHeader
        kicker="Your tickets"
        title="My bookings"
        intro="Every booking you have made, newest first. A booking can be cancelled until its event starts."
      />

      <section aria-label="Bookings" aria-busy={bookings.isFetching} className="mt-8">
        {renderBookings()}
      </section>

      <Dialog
        open={bookingToCancel !== undefined}
        title="Cancel this booking?"
        onClose={closeConfirmation}
        footer={
          <>
            <Button variant="secondary" onClick={closeConfirmation}>
              Keep booking
            </Button>
            <Button
              variant="danger"
              loading={cancellation.isPending}
              onClick={() => bookingToCancel && cancellation.mutate(bookingToCancel)}
            >
              Yes, cancel booking
            </Button>
          </>
        }
      >
        {bookingToCancel && (
          <p>
            Your {bookingToCancel.tickets} {bookingToCancel.tickets === 1 ? 'ticket' : 'tickets'}{' '}
            for {bookingToCancel.event.name} will be released for others to book. This cannot be
            undone.
          </p>
        )}
      </Dialog>
    </>
  );
}
