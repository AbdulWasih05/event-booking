import { Ban, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Event } from '../api/types';
import { CATEGORY_LABELS } from '../lib/categories';
import { formatDate, formatInr, formatTime } from '../lib/format';
import { Button } from './Button';
import { Chip } from './Chip';
import { ICON, ICON_SM } from './icons';

interface AdminEventsTableProps {
  events: Event[];
  onEdit: (event: Event) => void;
  onAddSeats: (event: Event) => void;
  onDelete: (event: Event) => void;
}

const COLUMNS = [
  { label: 'Code' },
  { label: 'Name' },
  { label: 'Category' },
  { label: 'Venue' },
  { label: 'Starts' },
  { label: 'Price', alignRight: true },
  { label: 'Seats', alignRight: true },
  { label: 'Actions', alignRight: true, pinned: true },
];

// Borders are on the cells (the table uses separate borders), so the pinned Actions cell carries its
// own row line with it instead of leaving it behind in the scrolled grid.
const CELL = 'border-t border-rule px-3 py-3 align-middle transition-colors duration-150';
// Pinned to the right edge of the scrolling region, over the columns that pass beneath it. From `xl`
// the whole table fits, so the line that marks the pinned column off is not needed.
const PINNED = 'sticky right-0 border-l border-rule xl:border-l-0';

/** The start as date and time that each stay on one line, so a narrow column breaks only between them. */
function StartsAt({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={iso}>
      <span className="whitespace-nowrap">{formatDate(iso)},</span>{' '}
      <span className="whitespace-nowrap">{formatTime(iso)}</span>
    </time>
  );
}

/**
 * The admin's list of events. It is wider than a phone, so it sits in a region that scrolls sideways
 * on its own (the page never does), and that a keyboard user can focus and scroll with the arrow keys.
 * The Actions column stays pinned to the region's right edge, so Edit, Add seats and Delete are in
 * reach at any width without scrolling; below `sm` the three buttons stack to keep that column narrow.
 */
export function AdminEventsTable({ events, onEdit, onAddSeats, onDelete }: AdminEventsTableProps) {
  return (
    <>
      <div
        role="region"
        aria-label="Events table"
        tabIndex={0}
        className="overflow-x-auto rounded-card border border-rule-strong bg-paper"
      >
        <table className="w-full min-w-[66rem] border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              {COLUMNS.map((column) => (
                <th
                  key={column.label}
                  scope="col"
                  className={`bg-sheet px-3 py-2.5 text-xs font-semibold tracking-[0.05em] text-muted uppercase ${
                    column.alignRight ? 'text-right' : 'text-left'
                  } ${column.pinned ? PINNED : ''}`}
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id} className="group">
                <td
                  className={`${CELL} font-mono text-[12.5px] whitespace-nowrap text-muted group-hover:bg-sheet`}
                >
                  {event.eventCode}
                </td>
                <th
                  scope="row"
                  className={`${CELL} min-w-48 text-left font-medium break-words group-hover:bg-sheet`}
                >
                  {event.name}
                </th>
                <td className={`${CELL} group-hover:bg-sheet`}>
                  {CATEGORY_LABELS[event.category]}
                </td>
                <td className={`${CELL} break-words text-muted group-hover:bg-sheet`}>
                  {event.venue}
                </td>
                <td className={`${CELL} group-hover:bg-sheet`}>
                  <StartsAt iso={event.startsAt} />
                </td>
                <td
                  className={`${CELL} text-right whitespace-nowrap tabular-nums group-hover:bg-sheet`}
                >
                  {event.ticketPriceInPaise === 0 ? 'Free' : formatInr(event.ticketPriceInPaise)}
                </td>
                <td
                  className={`${CELL} text-right whitespace-nowrap tabular-nums group-hover:bg-sheet`}
                >
                  {event.seatsAvailable === 0 ? (
                    <Chip tone="failing">
                      <Ban {...ICON_SM} />
                      Sold out
                    </Chip>
                  ) : (
                    event.seatsAvailable.toLocaleString('en-IN')
                  )}
                </td>
                <td className={`${CELL} ${PINNED} bg-paper group-hover:bg-sheet`}>
                  <div className="flex flex-col gap-1.5 sm:flex-row sm:justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="max-sm:justify-start"
                      aria-label={`Edit ${event.name}`}
                      onClick={() => onEdit(event)}
                    >
                      <Pencil {...ICON} />
                      Edit
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="max-sm:justify-start"
                      aria-label={`Add seats to ${event.name}`}
                      onClick={() => onAddSeats(event)}
                    >
                      <Plus {...ICON} />
                      Add seats
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="max-sm:justify-start"
                      aria-label={`Delete ${event.name}`}
                      onClick={() => onDelete(event)}
                    >
                      <Trash2 {...ICON} />
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Below `lg` the table is wider than the page, so say that there is more to the side. */}
      <p className="mt-2 text-[13px] text-muted lg:hidden">
        Scroll the table sideways to see every column. The actions stay in view.
      </p>
    </>
  );
}
