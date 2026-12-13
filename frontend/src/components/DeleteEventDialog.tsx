import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { ApiError } from '../api/client';
import { toUserMessage } from '../api/errors';
import { deleteEvent } from '../api/events';
import type { Event } from '../api/types';
import { EVENTS_QUERY_KEY } from '../lib/queryKeys';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { FormAlert } from './FormAlert';
import { ICON } from './icons';
import { useToast } from './Toast';

interface DeleteEventDialogProps {
  event: Event;
  onClose: () => void;
}

function hasBookings(failure: unknown): boolean {
  return failure instanceof ApiError && failure.code === 'EVENT_HAS_BOOKINGS';
}

/** Asks before deleting `event`. A refusal because of confirmed bookings (BR-13) is explained here. */
export function DeleteEventDialog({ event, onClose }: DeleteEventDialogProps) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const deletion = useMutation({
    mutationFn: () => deleteEvent(event.id),
    onSuccess: () => {
      toast.success(`Deleted ${event.name}.`);
      onClose();
    },
    onError: (failure) => {
      if (hasBookings(failure)) return;
      // For example it was already deleted in another tab: nothing more to do in this dialog.
      toast.error(toUserMessage(failure));
      onClose();
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY }),
  });

  const isRefused = hasBookings(deletion.error);

  function close() {
    if (!deletion.isPending) onClose();
  }

  return (
    <Dialog
      open
      title="Delete this event?"
      onClose={close}
      footer={
        isRefused ? (
          <Button variant="secondary" onClick={close}>
            Close
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={close}>
              Keep event
            </Button>
            <Button variant="danger" loading={deletion.isPending} onClick={() => deletion.mutate()}>
              {!deletion.isPending && <Trash2 {...ICON} />}
              Yes, delete event
            </Button>
          </>
        )
      }
    >
      <p>
        <span className="font-semibold break-words text-ink">
          {event.name} ({event.eventCode})
        </span>{' '}
        {isRefused ? 'was not deleted.' : 'will be removed for everyone. This cannot be undone.'}
      </p>

      {isRefused && (
        <FormAlert className="mt-4">
          {toUserMessage(deletion.error)} People have tickets for it: it can be deleted only once
          those bookings have been cancelled.
        </FormAlert>
      )}
    </Dialog>
  );
}
