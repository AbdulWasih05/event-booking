import type { Event } from '../api/types';

/** The admin's list at a glance. Every number is counted from the events already on the page. */
export function AdminStats({ events }: { events: Event[] }) {
  const seatsLeft = events.reduce((total, event) => total + event.seatsAvailable, 0);
  const soldOut = events.filter((event) => event.seatsAvailable === 0).length;

  const stats = [
    { label: 'Events listed', value: events.length },
    { label: 'Seats left in total', value: seatsLeft },
    { label: 'Events sold out', value: soldOut },
  ];

  return (
    <dl className="grid grid-cols-3 gap-2 sm:gap-3">
      {stats.map((stat) => (
        // Reversed, so the number is read first on screen while the term still comes first in the markup.
        <div
          key={stat.label}
          className="flex min-w-0 flex-col-reverse justify-end rounded-card border border-rule bg-sheet p-3 sm:p-4"
        >
          <dt className="mt-1 text-[13px] leading-snug text-muted">{stat.label}</dt>
          <dd className="text-2xl leading-tight font-semibold tracking-tight tabular-nums sm:text-[28px]">
            {stat.value.toLocaleString('en-IN')}
          </dd>
        </div>
      ))}
    </dl>
  );
}
