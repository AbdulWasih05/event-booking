import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { createEvent, updateEvent } from '../api/events';
import { CATEGORIES, type Category, type Event } from '../api/types';
import { CATEGORY_LABELS } from '../lib/categories';
import {
  EMPTY_EVENT_FORM,
  fromEventServerError,
  toCreateEventInput,
  toEventChanges,
  toEventFormValues,
  validateEventForm,
  type EventFormErrors,
  type EventFormValues,
} from '../lib/eventForm';
import { EVENTS_QUERY_KEY } from '../lib/queryKeys';
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Field } from './Field';
import { FormAlert } from './FormAlert';
import { SelectField } from './SelectField';
import { useToast } from './Toast';

interface EventFormProps {
  /** The event to edit. Leave it out to create a new one. */
  event?: Event;
  /** The current time, for "is the start in the future?". Tests pass it in. */
  now?: Date;
  onClose: () => void;
}

/** The admin's create and edit form, in a dialog. Editing sends only what changed (PUT is partial). */
export function EventForm({ event, now, onClose }: EventFormProps) {
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();
  const [initial] = useState(() => (event ? toEventFormValues(event) : undefined));
  const [values, setValues] = useState<EventFormValues>(initial ?? EMPTY_EVENT_FORM);
  const [errors, setErrors] = useState<EventFormErrors>({});
  const [formError, setFormError] = useState<string>();
  const [isUnchanged, setIsUnchanged] = useState(false);

  const save = useMutation({
    mutationFn: () =>
      event && initial
        ? updateEvent(event.id, toEventChanges(values, initial))
        : createEvent(toCreateEventInput(values)),
    onSuccess: (saved) => {
      toast.success(`${event ? 'Saved' : 'Created'} ${saved.name}.`);
      onClose();
    },
    onError: (failure) => {
      const refused = fromEventServerError(failure);
      setErrors(refused.fieldErrors);
      setFormError(refused.formError);
      focusFirstInvalid();
    },
    // Even a refusal can mean the table is out of date (the event was changed or removed elsewhere).
    onSettled: () => void queryClient.invalidateQueries({ queryKey: EVENTS_QUERY_KEY }),
  });

  function setField<Key extends keyof EventFormValues>(field: Key, value: EventFormValues[Key]) {
    setValues((current) => ({ ...current, [field]: value }));
    setIsUnchanged(false);
  }

  function textField(field: Exclude<keyof EventFormValues, 'category'>) {
    return {
      name: field,
      value: values[field],
      error: errors[field],
      onChange: (change: { target: { value: string } }) => setField(field, change.target.value),
    };
  }

  function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    if (save.isPending) return;

    const found = validateEventForm(values, now ?? new Date(), initial);
    setErrors(found);
    setFormError(undefined);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    // An empty PUT is refused by the server, and there is nothing to save anyway.
    if (initial && Object.keys(toEventChanges(values, initial)).length === 0) {
      setIsUnchanged(true);
      return;
    }
    save.mutate();
  }

  return (
    <Dialog
      open
      size="wide"
      title={event ? 'Edit event' : 'New event'}
      onClose={() => !save.isPending && onClose()}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={save.isPending}>
            {event ? 'Save changes' : 'Create event'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className="mt-1 grid gap-4 sm:grid-cols-2"
      >
        {formError && <FormAlert className="sm:col-span-2">{formError}</FormAlert>}
        <Field
          label="Event code"
          autoComplete="off"
          autoCapitalize="characters"
          hint="3 to 20 letters, digits and dashes, like CONC-2027-01."
          {...textField('eventCode')}
          onChange={(change) => setField('eventCode', change.target.value.toUpperCase())}
        />
        <SelectField
          label="Category"
          name="category"
          value={values.category}
          error={errors.category}
          onChange={(change) => setField('category', change.target.value as Category | '')}
        >
          <option value="">Choose a category</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectField>
        <Field label="Name" autoComplete="off" className="sm:col-span-2" {...textField('name')} />
        <Field label="Venue" autoComplete="off" className="sm:col-span-2" {...textField('venue')} />
        <Field
          label="Starts at"
          type="datetime-local"
          hint="In your local time."
          className="sm:col-span-2"
          {...textField('startsAt')}
        />
        <Field
          label="Ticket price (₹)"
          inputMode="decimal"
          autoComplete="off"
          hint="0 for a free event."
          {...textField('price')}
        />
        {event ? (
          <p className="self-center text-[13px] leading-5 text-muted">
            <span className="font-medium text-ink tabular-nums">
              {event.seatsAvailable.toLocaleString('en-IN')}{' '}
              {event.seatsAvailable === 1 ? 'seat' : 'seats'} available.
            </span>{' '}
            To add more, use Add seats in the table.
          </p>
        ) : (
          <Field
            label="Seats available"
            inputMode="numeric"
            autoComplete="off"
            {...textField('seats')}
          />
        )}
        {isUnchanged && (
          <p
            role="status"
            className="animate-fade-in rounded-control border border-rule-strong bg-sheet px-3 py-2 text-sm sm:col-span-2"
          >
            Nothing has changed yet. Edit a field, or cancel to leave the event as it is.
          </p>
        )}
      </form>
    </Dialog>
  );
}
