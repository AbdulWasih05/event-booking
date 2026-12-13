import { Ticket } from 'lucide-react';
import type { Event } from '../api/types';
import { formatDateParts } from '../lib/format';
import { usePageTitle } from '../lib/usePageTitle';
import { ICON } from './icons';

/**
 * "7 events on sale · next up: Indie Night Live, Sun 20 Dec". Counted from the list on screen.
 * "Next up" is the soonest event that still has seats: a sold-out show is nobody's next night out.
 */
function summarise(events: Event[]): string {
  const count = `${events.length} ${events.length === 1 ? 'event' : 'events'} on sale`;
  const bookable = events.filter((event) => event.seatsAvailable > 0);
  const [first, ...rest] = bookable;
  if (!first) return count;

  // ISO instants in UTC sort as text in time order.
  const next = rest.reduce(
    (soonest, event) => (event.startsAt < soonest.startsAt ? event : soonest),
    first,
  );
  const { weekday, day, month } = formatDateParts(next.startsAt);
  return `${count} · next up: ${next.name}, ${weekday} ${day} ${month}`;
}

interface EventsHeroProps {
  /** The events on screen. Leave it out while they are loading: the summary waits for them. */
  events?: Event[];
}

/**
 * The top of the Events page: the page's h1 on a soft wash of colour, the one place the product
 * raises its voice. The wash runs the full width of the window behind the page's column.
 */
export function EventsHero({ events }: EventsHeroProps) {
  usePageTitle('Upcoming events');

  return (
    // The wash is a pseudo-element as wide as the window (the shell clips what overhangs the
    // scrollbar), so the text stays in the page's column. It fades into the page at its lower edge.
    <div className="relative isolate -mt-10 pt-10 pb-6 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:hero-wash sm:-mt-12 sm:pt-14 sm:pb-8">
      <h1 className="text-[clamp(36px,6.5vw,60px)] leading-[1.05] font-bold tracking-[-0.04em]">
        Upcoming events
      </h1>
      <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-ink-2 sm:text-lg">
        Find your next night out. Nothing is booked until you confirm it.
      </p>
      {events && events.length > 0 && (
        <p className="mt-5 flex items-start gap-2 text-sm font-medium text-ink-2">
          <Ticket {...ICON} className="mt-[3px] shrink-0 text-muted" />
          {summarise(events)}
        </p>
      )}
    </div>
  );
}
