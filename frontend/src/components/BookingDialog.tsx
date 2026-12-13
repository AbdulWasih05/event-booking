import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { bookTickets } from '../api/bookings';
import { ApiError } from '../api/client';
import { toUserMessage } from '../api/errors';
import type { Event } from '../api/types';
import { formatDateTime, formatInr } from '../lib/format';
import { BOOKINGS_QUERY_KEY, EVENTS_QUERY_KEY } from '../lib/queryKeys';
import { parseWholeNumber } from '../lib/wholeNumber';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field } from './Field';
import { FormAlert } from './FormAlert';
import { useToast } from './Toast';

interface BookingDialogProps {
  event: Event;
  onClose: () => void;
}

// The server's answers that mean the event on screen is out of date.
const STALE_EVENT_CODES = ['INSUFFICIENT_SEATS', 'EVENT_ALREADY_STARTED'];

/** What is wrong with the typed quantity (BR-2, BR-3), or undefined when it can be booked. */
function quantityError(text: string, seatsAvailable: number): string | undefined {
  if (text.trim() === '') return 'Enter how many tickets you want.';
  const tickets = parseWholeNumber(text);
  if (tickets === null) return 'Enter a whole number of tickets.';
  if (tickets < 1) return 'Book at least 1 ticket.';
  if (seatsAvailable <= 0) return 'This event is sold out.';
  if (tickets > seatsAvailable) {
    return seatsAvailable === 1
      ? 'Only 1 seat is available.'
      : `Only ${seatsAvailable} seats are available.`;
  }
  return undefined;
}

/** Asks how many tickets to book for `event`, shows the total, and makes the booking. */
export function BookingDialog({ event, onClose }: BookingDialogProps) {
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [quantity, setQuantity] = useState('1');

  const error = quantityError(quantity, event.seatsAvailable);
  const tickets = error ? undefined : (parseWholeNumber(quantity) ?? undefined);

  const booking = useMutation({
    mutationFn: (count: number) => bookTickets(event.id, count),
    onSuccess: (_booking, count) => {
      toast.success(`Booked ${count} ${count === 1 ? 'ticket' : 'tickets'} for ${event.name}.`);
      void queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY });
      onClose();
    },
    onError: (failure) => {
      if (failure instanceof ApiError && STALE_EVENT_CODES.includes(failure.code)) {
        void queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY });
      }
    },
  });

  const total = tickets === undefined ? '—' : formatInr(event.ticketPriceInPaise * tickets);

  function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    if (tickets === undefined || booking.isPending) return;
    booking.mutate(tickets);
  }

  return (
    <Dialog
      open
      title={`Book tickets for ${event.name}`}
      // Closing mid-request would let the booking's success close whichever dialog is open by then.
      onClose={() => !booking.isPending && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={booking.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={tickets === undefined}
            loading={booking.isPending}
          >
            Confirm booking
          </Button>
        </>
      }
    >
      <p className="text-muted">
        {event.venue} · {formatDateTime(event.startsAt)}
      </p>

      <form id={formId} noValidate onSubmit={handleSubmit} className="mt-5">
        <Field
          label="Number of tickets"
          name="tickets"
          inputMode="numeric"
          autoComplete="off"
          value={quantity}
          onChange={(change) => setQuantity(change.target.value)}
          error={error}
          hint={`${formatInr(event.ticketPriceInPaise)} each. ${event.seatsAvailable.toLocaleString('en-IN')} available.`}
        />
      </form>

      <dl className="mt-5 flex items-baseline justify-between border-t border-rule pt-4">
        <dt className="text-sm text-muted">Total</dt>
        <dd className="text-2xl leading-none font-semibold tracking-tight text-ink tabular-nums">
          {/* Keyed by its text, so a new total fades in rather than snapping. */}
          <span key={total} className="inline-block animate-fade-in">
            {total}
          </span>
        </dd>
      </dl>

      {booking.isError && <FormAlert className="mt-4">{toUserMessage(booking.error)}</FormAlert>}
    </Dialog>
  );
}
