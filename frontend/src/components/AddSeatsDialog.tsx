import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { toUserMessage } from '../api/errors';
import { addSeats } from '../api/events';
import type { Event } from '../api/types';
import { MAX_SEATS, MAX_SEATS_MESSAGE } from '../lib/limits';
import { EVENTS_QUERY_KEY } from '../lib/queryKeys';
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid';
import { parseWholeNumber } from '../lib/wholeNumber';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field } from './Field';
import { FormAlert } from './FormAlert';
import { useToast } from './Toast';

interface AddSeatsDialogProps {
  event: Event;
  onClose: () => void;
}

/** What is wrong with the typed number of seats (BR-10), or undefined when it can be added. */
function seatsError(text: string, seatsAvailable: number): string | undefined {
  if (text.trim() === '') return 'Enter how many seats to add.';
  const seats = parseWholeNumber(text);
  if (seats === null) return 'Enter a whole number of seats.';
  if (seats < 1) return 'Add at least 1 seat.';
  if (seatsAvailable + seats > MAX_SEATS) return MAX_SEATS_MESSAGE;
  return undefined;
}

function countSeats(seats: number): string {
  return `${seats.toLocaleString('en-IN')} ${seats === 1 ? 'seat' : 'seats'}`;
}

/** Asks how many seats to add to `event`, shows the total it will have, and adds them. */
export function AddSeatsDialog({ event, onClose }: AddSeatsDialogProps) {
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();
  const [text, setText] = useState('');
  // Nothing is called an error until the admin has tried to submit it.
  const [wasSubmitted, setWasSubmitted] = useState(false);

  const error = seatsError(text, event.seatsAvailable);
  const seats = error ? undefined : (parseWholeNumber(text) ?? undefined);

  const adding = useMutation({
    mutationFn: (count: number) => addSeats(event.id, count),
    onSuccess: (_event, count) => {
      toast.success(`Added ${countSeats(count)} to ${event.name}.`);
      onClose();
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY }),
  });

  const newTotal = seats === undefined ? '—' : countSeats(event.seatsAvailable + seats);

  function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    setWasSubmitted(true);
    if (adding.isPending) return;
    if (seats === undefined) focusFirstInvalid();
    else adding.mutate(seats);
  }

  return (
    <Dialog
      open
      title={`Add seats to ${event.name}`}
      onClose={() => !adding.isPending && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={adding.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={adding.isPending}>
            Add seats
          </Button>
        </>
      }
    >
      <p className="text-muted">{countSeats(event.seatsAvailable)} available now.</p>

      <form id={formId} ref={formRef} noValidate onSubmit={handleSubmit} className="mt-5">
        <Field
          label="Seats to add"
          name="seats"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(change) => setText(change.target.value)}
          error={wasSubmitted ? error : undefined}
          hint="A whole number, 1 or more."
        />
      </form>

      <dl className="mt-5 flex items-baseline justify-between border-t border-rule pt-4">
        <dt className="text-sm text-muted">New total</dt>
        <dd className="text-2xl leading-none font-semibold tracking-tight text-ink tabular-nums">
          <span key={newTotal} className="inline-block animate-fade-in">
            {newTotal}
          </span>
        </dd>
      </dl>

      {/* In the dialog, not a toast: on a phone a toast would cover the buttons below. */}
      {adding.isError && <FormAlert className="mt-4">{toUserMessage(adding.error)}</FormAlert>}
    </Dialog>
  );
}
