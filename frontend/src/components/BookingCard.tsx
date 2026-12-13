import { Ban, CalendarDays, CircleCheck, MapPin, Ticket } from 'lucide-react';
import { useId } from 'react';
import type { BookingWithEvent } from '../api/types';
import { CATEGORY_LABELS } from '../lib/categories';
import { hasEventStarted } from '../lib/eventTime';
import { formatDateTime, formatInr } from '../lib/format';
import { Badge } from './Badge';
import { Button } from './Button';
import { CATEGORY_ICONS } from './categoryIcons';
import { Chip } from './Chip';
import { ICON_SM } from './icons';

interface BookingCardProps {
  booking: BookingWithEvent;
  now: Date;
  onCancel: (booking: BookingWithEvent) => void;
}

/**
 * One of the user's bookings, as a row of the list. Cancel is offered only while it is confirmed
 * and the event has not started (BR-7, BR-8). A cancelled booking is finished work, so it recedes.
 */
export function BookingCard({ booking, now, onCancel }: BookingCardProps) {
  const headingId = useId();
  const { event } = booking;
  const isConfirmed = booking.status === 'confirmed';
  const hasStarted = hasEventStarted(event.startsAt, now);
  const CategoryIcon = CATEGORY_ICONS[event.category];

  return (
    <article
      aria-labelledby={headingId}
      className="flex flex-col gap-4 px-4 py-4 transition-colors duration-150 hover:bg-sheet sm:flex-row sm:items-start sm:justify-between sm:px-5"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h2
            id={headingId}
            className={`text-base leading-snug font-semibold tracking-tight break-words ${
              isConfirmed ? '' : 'text-muted'
            }`}
          >
            {event.name}
          </h2>
          {isConfirmed ? (
            <Badge tone="success">
              <CircleCheck {...ICON_SM} />
              Confirmed
            </Badge>
          ) : (
            <Badge>
              <Ban {...ICON_SM} />
              Cancelled
            </Badge>
          )}
        </div>

        <div className="mt-1.5 flex flex-col gap-x-4 gap-y-0.5 text-sm text-muted sm:flex-row sm:flex-wrap">
          <p className="flex items-start gap-1.5 break-words">
            <MapPin {...ICON_SM} className="mt-1 shrink-0 text-subtle" />
            {event.venue}
          </p>
          <p className="flex items-start gap-1.5">
            <CalendarDays {...ICON_SM} className="mt-1 shrink-0 text-subtle" />
            <time dateTime={event.startsAt} title={event.startsAt}>
              {formatDateTime(event.startsAt)}
            </time>
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {/* The same colour as the event's ticket; a cancelled booking gives it up. */}
          <Badge tone={isConfirmed ? event.category : 'neutral'}>
            <CategoryIcon {...ICON_SM} />
            {CATEGORY_LABELS[event.category]}
          </Badge>
          <Chip>
            <Ticket {...ICON_SM} />
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
          </Chip>
          <Chip>{formatInr(booking.totalPriceInPaise)} paid</Chip>
        </div>

        <p className="mt-3 text-[13px] leading-5 text-muted">
          Booked on <time dateTime={booking.bookedAt}>{formatDateTime(booking.bookedAt)}</time>
          {booking.cancelledAt && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="whitespace-nowrap max-sm:block">
                Cancelled on{' '}
                <time dateTime={booking.cancelledAt}>{formatDateTime(booking.cancelledAt)}</time>
              </span>
            </>
          )}
        </p>
      </div>

      {isConfirmed &&
        (hasStarted ? (
          <p className="shrink-0 text-sm text-muted">Event has started</p>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => onCancel(booking)}>
            Cancel booking
          </Button>
        ))}
    </article>
  );
}
