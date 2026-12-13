import { Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toUserMessage } from '../api/errors';
import { listEvents } from '../api/events';
import type { Event } from '../api/types';
import { AddSeatsDialog } from '../components/AddSeatsDialog';
import { AdminStats } from '../components/AdminStats';
import { AdminEventsTable } from '../components/AdminEventsTable';
import { Button } from '../components/Button';
import { DeleteEventDialog } from '../components/DeleteEventDialog';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { EventForm } from '../components/EventForm';
import { ICON } from '../components/icons';
import { LoadingState } from '../components/LoadingState';
import { PageHeader } from '../components/PageHeader';
import { EVENTS_QUERY_KEY } from '../lib/queryKeys';

/** The one dialog that is open, if any. */
type Action =
  { kind: 'create' } | { kind: 'edit' | 'addSeats' | 'delete'; event: Event } | undefined;

export function AdminPage() {
  const [action, setAction] = useState<Action>();
  const close = () => setAction(undefined);

  // The same key as the unfiltered list on the Events page, so the two share one cached answer.
  const events = useQuery({ queryKey: [...EVENTS_QUERY_KEY, {}], queryFn: listEvents });

  function renderEvents() {
    if (events.isPending) {
      return <LoadingState label="Loading events" shape="table" />;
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
      return (
        <EmptyState
          title="No upcoming events"
          description="Create an event and it will show up here and on the Events page."
        />
      );
    }
    return (
      <>
        <AdminStats events={events.data} />
        <div className="mt-6">
          <AdminEventsTable
            events={events.data}
            onEdit={(event) => setAction({ kind: 'edit', event })}
            onAddSeats={(event) => setAction({ kind: 'addSeats', event })}
            onDelete={(event) => setAction({ kind: 'delete', event })}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        kicker="Admin"
        title="Manage events"
        intro="Create, edit and remove events, and add seats. Only upcoming events are listed: one that has started no longer appears here."
        action={
          <Button onClick={() => setAction({ kind: 'create' })}>
            <Plus {...ICON} />
            New event
          </Button>
        }
      />

      <section aria-label="Events" aria-busy={events.isFetching} className="mt-8">
        {renderEvents()}
      </section>

      {action?.kind === 'create' && <EventForm onClose={close} />}
      {action?.kind === 'edit' && <EventForm event={action.event} onClose={close} />}
      {action?.kind === 'addSeats' && <AddSeatsDialog event={action.event} onClose={close} />}
      {action?.kind === 'delete' && <DeleteEventDialog event={action.event} onClose={close} />}
    </>
  );
}
