import { ArrowRight, Ban, Clock } from 'lucide-react';
import type { Event } from '../api/types';
import { hasEventStarted } from '../lib/eventTime';
import { Button } from './Button';
import { ICON } from './icons';

interface BookButtonProps {
  event: Pick<Event, 'startsAt' | 'seatsAvailable'>;
  now: Date;
  onBook: () => void;
}

/** Opens the booking flow, or is disabled with the reason as its label (BR-3, BR-4). */
export function BookButton({ event, now, onBook }: BookButtonProps) {
  // "Started" first: it is final, while a sold-out event can get seats back.
  if (hasEventStarted(event.startsAt, now)) {
    return (
      <Button variant="secondary" disabled>
        <Clock {...ICON} />
        Already started
      </Button>
    );
  }
  if (event.seatsAvailable <= 0) {
    return (
      <Button variant="secondary" disabled>
        <Ban {...ICON} />
        Sold out
      </Button>
    );
  }
  return (
    <Button onClick={onBook}>
      Book tickets
      {/* The arrow leans towards where the click leads. */}
      <ArrowRight
        {...ICON}
        className="transition-transform duration-150 group-hover/button:translate-x-0.5"
      />
    </Button>
  );
}
