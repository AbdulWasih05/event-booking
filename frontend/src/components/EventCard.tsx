import { Ban, Flame, MapPin } from 'lucide-react';
import { useId } from 'react';
import type { Category, Event } from '../api/types';
import { CATEGORY_LABELS } from '../lib/categories';
import { hasEventStarted } from '../lib/eventTime';
import { formatDateParts, formatDateTime, formatInr, formatTime } from '../lib/format';
import { Badge } from './Badge';
import { BookButton } from './BookButton';
import { CATEGORY_ICONS } from './categoryIcons';
import { Chip } from './Chip';
import { ICON_SM } from './icons';

interface EventCardProps {
  event: Event;
  now: Date;
  onBook: (event: Event) => void;
}

/** The category's hue on the stub: its soft tint behind, the full colour on the day number. */
const STUB_COLOURS: Record<Category, { tint: string; day: string }> = {
  concert: { tint: 'bg-concert-soft', day: 'text-concert' },
  conference: { tint: 'bg-conference-soft', day: 'text-conference' },
  sports: { tint: 'bg-sports-soft', day: 'text-sports' },
  theatre: { tint: 'bg-theatre-soft', day: 'text-theatre' },
};

/** At or below this many seats the card nudges the reader that the event is nearly full. */
const LOW_STOCK_SEATS = 10;

function SeatsLeft({ seats }: { seats: number }) {
  if (seats <= 0) {
    return (
      <Chip tone="failing">
        <Ban {...ICON_SM} />
        Sold out
      </Chip>
    );
  }
  if (seats <= LOW_STOCK_SEATS) {
    return (
      <Chip tone="warning">
        <Flame {...ICON_SM} />
        Only {seats} {seats === 1 ? 'seat' : 'seats'} left
      </Chip>
    );
  }
  return <Chip>{seats.toLocaleString('en-IN')} seats left</Chip>;
}

// The two notches where the stub tears off: half-discs in the page colour, cut into the card's
// edge at the perforation. Each is a disc centred on the edge inside a box that shows only its
// inner half, so the card's border appears to run round it. `--edge` is the card's border colour.
const NOTCH_BOX = 'absolute top-11 h-3 w-[7px] -translate-y-1/2 overflow-hidden';
const NOTCH_BOX_SIDE =
  'ticket:left-26 ticket:h-[7px] ticket:w-3 ticket:-translate-x-1/2 ticket:translate-y-0';
const NOTCH_DISC =
  'absolute top-0 size-3 rounded-full border border-(--edge) bg-paper transition-colors duration-200';

/** The date as the stub of the ticket: a strip across the top on a phone, a column down the side from 480px. */
function DateStub({ iso, colours }: { iso: string; colours?: { tint: string; day: string } }) {
  const { weekday, day, month, year } = formatDateParts(iso);

  return (
    <time
      dateTime={iso}
      title={iso}
      className={`${colours?.tint ?? 'bg-sheet'} flex h-11 shrink-0 items-baseline gap-2 rounded-t-[7px] border-b border-dashed border-(--edge) px-5 leading-[2.75rem] transition-colors duration-200 ticket:h-auto ticket:w-26 ticket:flex-col ticket:items-center ticket:justify-center ticket:gap-0 ticket:rounded-l-[7px] ticket:rounded-tr-none ticket:border-r ticket:border-b-0 ticket:px-2 ticket:py-5 ticket:leading-none`}
    >
      {/* One plain sentence for screen readers; the set-apart pieces are for the eye. */}
      <span className="sr-only">{formatDateTime(iso)}</span>
      <span
        aria-hidden="true"
        className="font-mono text-[11px] font-semibold tracking-[0.1em] text-ink-2 uppercase"
      >
        {weekday}
      </span>
      <span
        aria-hidden="true"
        className={`font-mono text-lg font-bold tabular-nums ticket:mt-2 ticket:text-[34px] ${
          colours?.day ?? 'text-muted'
        }`}
      >
        {day}
      </span>
      <span aria-hidden="true" className="text-xs text-ink-2 ticket:mt-2">
        {month} {year}
      </span>
      <span
        aria-hidden="true"
        className="text-xs font-semibold text-ink max-ticket:ml-auto ticket:mt-3"
      >
        {formatTime(iso)}
      </span>
    </time>
  );
}

/**
 * One upcoming event, drawn as a ticket: the date on a tear-off stub in the category's colour, then what and where, and along
 * the bottom the price, the seats left and the one way to act on it.
 */
export function EventCard({ event, now, onBook }: EventCardProps) {
  const headingId = useId();
  const CategoryIcon = CATEGORY_ICONS[event.category];
  const isBookable = !hasEventStarted(event.startsAt, now) && event.seatsAvailable > 0;

  return (
    <article
      aria-labelledby={headingId}
      // Only a ticket that can still be booked answers the pointer: it lifts, and its edge darkens.
      className={`group/ticket relative flex h-full flex-col rounded-card border border-(--edge) bg-paper transition-[translate,box-shadow,border-color] duration-200 ease-state [--edge:var(--color-rule-strong)] ticket:flex-row ${
        isBookable
          ? 'focus-within:-translate-y-0.5 focus-within:shadow-lift focus-within:[--edge:var(--color-subtle)] hover:-translate-y-0.5 hover:shadow-lift hover:[--edge:var(--color-subtle)]'
          : ''
      }`}
    >
      {/* A ticket that cannot be booked loses its colour along with its lift. */}
      <DateStub
        iso={event.startsAt}
        colours={isBookable ? STUB_COLOURS[event.category] : undefined}
      />
      <span aria-hidden="true" className={`${NOTCH_BOX} ${NOTCH_BOX_SIDE} -left-px ticket:-top-px`}>
        <span className={`${NOTCH_DISC} -left-1.5 ticket:left-0 ticket:-top-1.5`} />
      </span>
      <span
        aria-hidden="true"
        className={`${NOTCH_BOX} ${NOTCH_BOX_SIDE} -right-px ticket:top-auto ticket:right-auto ticket:-bottom-px`}
      >
        <span
          className={`${NOTCH_DISC} -right-1.5 ticket:top-auto ticket:right-auto ticket:-bottom-1.5 ticket:left-0`}
        />
      </span>

      <div className="flex min-w-0 flex-1 flex-col p-5">
        <p className="flex items-center justify-between gap-2">
          <Badge tone={isBookable ? event.category : 'neutral'}>
            <CategoryIcon {...ICON_SM} />
            {CATEGORY_LABELS[event.category]}
          </Badge>
          {event.seatsAvailable <= 0 && (
            // The stamp across a ticket that is gone. The chip and the button below say it in words.
            <span
              aria-hidden="true"
              className="-rotate-6 rounded border-2 border-human px-1.5 py-0.5 font-mono text-[11px] leading-none font-bold tracking-[0.12em] text-human uppercase"
            >
              Sold out
            </span>
          )}
        </p>
        <h2
          id={headingId}
          className={`mt-3 line-clamp-2 text-[22px] leading-tight font-bold tracking-[-0.025em] break-words ${
            isBookable ? '' : 'text-muted'
          }`}
        >
          {event.name}
        </h2>
        <p className="mt-1.5 flex items-start gap-1.5 text-sm break-words text-muted">
          <MapPin {...ICON_SM} className="mt-1 shrink-0 text-subtle" />
          {event.venue}
        </p>

        <div className="mt-auto pt-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-rule pt-4">
            <p className="leading-none">
              <span className="block text-2xl font-bold tracking-tight tabular-nums">
                {event.ticketPriceInPaise === 0 ? 'Free' : formatInr(event.ticketPriceInPaise)}
              </span>
              <span className="mt-1.5 block text-xs text-muted">per ticket</span>
            </p>
            <SeatsLeft seats={event.seatsAvailable} />
            <div className="ml-auto">
              <BookButton event={event} now={now} onBook={() => onBook(event)} />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
