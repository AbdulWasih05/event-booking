import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { createEvent, updateEvent } from '../api/events';
import type { Event } from '../api/types';
import { makeEvent, NOW } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { EventForm } from './EventForm';

vi.mock('../api/events');

type User = ReturnType<typeof renderWithProviders>['user'];

// As typed into a datetime-local input: a wall-clock time where the viewer is, with no offset.
const STARTS_AT_LOCAL = '2027-01-16T19:30';
const STARTS_AT_ISO = new Date(2027, 0, 16, 19, 30).toISOString();

function renderForm(event?: Event) {
  const onClose = vi.fn();
  const view = renderWithProviders(<EventForm event={event} now={NOW} onClose={onClose} />);
  return { ...view, onClose };
}

function field(label: string) {
  return screen.getByLabelText(label);
}

/** Replaces a field's text in one step, which is much faster than typing it key by key. */
async function enter(user: User, label: string, text: string) {
  await user.clear(field(label));
  if (text === '') return;
  await user.click(field(label));
  await user.paste(text);
}

// user-event has no keystrokes for a datetime-local input, so its value is set directly.
function enterStartsAt(value: string) {
  fireEvent.change(field('Starts at'), { target: { value } });
}

async function fillValidEvent(user: User) {
  await enter(user, 'Event code', 'CONC-2027-09');
  await enter(user, 'Name', 'Indie Night');
  await enter(user, 'Venue', 'Blue Frog, Mumbai');
  await user.selectOptions(field('Category'), 'Concert');
  enterStartsAt(STARTS_AT_LOCAL);
  await enter(user, 'Ticket price (₹)', '1499');
  await enter(user, 'Seats available', '120');
}

function submit(user: User, name: string) {
  return user.click(screen.getByRole('button', { name }));
}

describe('EventForm: creating', () => {
  it('[BR-11] asks for every required field, starting at the first, without calling the server', async () => {
    const { user } = renderForm();

    expect(screen.getByRole('dialog', { name: 'New event' })).toBeInTheDocument();
    await submit(user, 'Create event');

    expect(field('Event code')).toHaveAccessibleDescription('Enter an event code.');
    expect(field('Name')).toHaveAccessibleDescription('Enter the event name.');
    expect(field('Venue')).toHaveAccessibleDescription('Enter the venue.');
    expect(field('Category')).toHaveAccessibleDescription('Choose a category.');
    expect(field('Starts at')).toHaveAccessibleDescription('Choose when the event starts.');
    expect(field('Ticket price (₹)')).toHaveAccessibleDescription(
      'Enter an amount in rupees, like 499 or 499.50.',
    );
    expect(field('Seats available')).toHaveAccessibleDescription(
      'Enter a whole number of seats, 0 or more.',
    );
    expect(field('Event code')).toHaveFocus();
    expect(createEvent).not.toHaveBeenCalled();
  });

  it.each([
    ['Event code', 'AB', 'Use 3 to 20 characters: letters, digits and dashes.'],
    ['Event code', 'ROCK FEST!', 'Use 3 to 20 characters: letters, digits and dashes.'],
    ['Name', 'x'.repeat(201), 'Use at most 200 characters.'],
    ['Venue', 'x'.repeat(201), 'Use at most 200 characters.'],
    ['Ticket price (₹)', '12.345', 'Enter an amount in rupees, like 499 or 499.50.'],
    ['Ticket price (₹)', '-5', 'Enter an amount in rupees, like 499 or 499.50.'],
    ['Seats available', '1.5', 'Enter a whole number of seats, 0 or more.'],
    ['Seats available', '-1', 'Enter a whole number of seats, 0 or more.'],
  ])('[BR-11] refuses the %s "%s"', async (label, text, message) => {
    const { user } = renderForm();
    await fillValidEvent(user);

    await enter(user, label, text);
    await submit(user, 'Create event');

    expect(field(label)).toBeInvalid();
    expect(field(label)).toHaveAccessibleDescription(message);
    expect(field(label)).toHaveFocus();
    expect(createEvent).not.toHaveBeenCalled();
  });

  it('[BR-11] refuses a start that is not in the future', async () => {
    const { user } = renderForm();
    await fillValidEvent(user);

    enterStartsAt('2026-12-01T18:00');
    await submit(user, 'Create event');

    expect(field('Starts at')).toHaveAccessibleDescription('The start must be in the future.');
    expect(createEvent).not.toHaveBeenCalled();
  });

  it('uppercases the event code as it is typed', async () => {
    const { user } = renderForm();

    await user.type(field('Event code'), 'conc-27');

    expect(field('Event code')).toHaveValue('CONC-27');
  });

  it('creates the event with paise, an ISO instant and trimmed text, then confirms and closes', async () => {
    vi.mocked(createEvent).mockResolvedValue(makeEvent());
    const { user, onClose } = renderForm();

    await fillValidEvent(user);
    await enter(user, 'Event code', 'conc-2027-09');
    await enter(user, 'Name', '  Indie Night ');
    await enter(user, 'Ticket price (₹)', '1499.50');
    await submit(user, 'Create event');

    expect(await screen.findByRole('status')).toHaveTextContent('Created Indie Night.');
    expect(createEvent).toHaveBeenCalledWith({
      eventCode: 'CONC-2027-09',
      name: 'Indie Night',
      venue: 'Blue Frog, Mumbai',
      category: 'concert',
      startsAt: STARTS_AT_ISO,
      ticketPriceInPaise: 149950,
      seatsAvailable: 120,
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('[BR-1] shows a taken event code on its field and keeps the form open', async () => {
    vi.mocked(createEvent).mockRejectedValue(
      new ApiError(409, 'EVENT_CODE_TAKEN', 'server wording'),
    );
    const { user, onClose } = renderForm();

    await fillValidEvent(user);
    await submit(user, 'Create event');

    expect(await screen.findByText('Another event already uses this event code.')).toBeVisible();
    expect(field('Event code')).toBeInvalid();
    expect(field('Event code')).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows the server's validation messages on the fields they are about", async () => {
    vi.mocked(createEvent).mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'Invalid request', [
        { path: 'body.startsAt', message: 'startsAt must be in the future' },
        { path: 'body.ticketPriceInPaise', message: 'Too big' },
      ]),
    );
    const { user } = renderForm();

    await fillValidEvent(user);
    await submit(user, 'Create event');

    expect(await screen.findByText('startsAt must be in the future')).toBeVisible();
    expect(field('Starts at')).toBeInvalid();
    expect(field('Ticket price (₹)')).toHaveAccessibleDescription('Too big');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows any other failure as an alert for the whole form', async () => {
    vi.mocked(createEvent).mockRejectedValue(new ApiError(403, 'FORBIDDEN', 'server wording'));
    const { user, onClose } = renderForm();

    await fillValidEvent(user);
    await submit(user, 'Create event');

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
      'You do not have permission to do that.',
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('EventForm: editing', () => {
  const event = makeEvent({ seatsAvailable: 120 });

  it('opens filled in with the event, in rupees and in the viewer’s own time', () => {
    renderForm(event);

    expect(screen.getByRole('dialog', { name: 'Edit event' })).toBeInTheDocument();
    expect(field('Event code')).toHaveValue('CONC-2027-01');
    expect(field('Name')).toHaveValue('Indie Night');
    expect(field('Venue')).toHaveValue('Blue Frog, Mumbai');
    expect(field('Category')).toHaveValue('concert');
    expect(field('Ticket price (₹)')).toHaveValue('1499');
    const startsAt = (field('Starts at') as HTMLInputElement).value;
    expect(new Date(startsAt).toISOString()).toBe(event.startsAt);
  });

  it('[BR-14] has no seats input: it shows the current seats and points to Add seats', () => {
    renderForm(event);

    expect(screen.queryByLabelText('Seats available')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent(
      '120 seats available. To add more, use Add seats in the table.',
    );
  });

  it('[BR-14] sends only the fields that changed, and never the seats', async () => {
    vi.mocked(updateEvent).mockResolvedValue(makeEvent({ ticketPriceInPaise: 99900 }));
    const { user, onClose } = renderForm(event);

    await enter(user, 'Ticket price (₹)', '999');
    await submit(user, 'Save changes');

    expect(await screen.findByRole('status')).toHaveTextContent('Saved Indie Night.');
    expect(updateEvent).toHaveBeenCalledWith('evt-1', { ticketPriceInPaise: 99900 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('sends a changed start time as an ISO instant along with the other changes', async () => {
    vi.mocked(updateEvent).mockResolvedValue(event);
    const { user } = renderForm(event);

    await enter(user, 'Venue', 'Royal Opera House, Mumbai');
    await user.selectOptions(field('Category'), 'Theatre');
    // A different month from the event's own start, so it is a change in every timezone.
    enterStartsAt('2027-02-20T18:15');
    await submit(user, 'Save changes');

    await screen.findByRole('status');
    expect(updateEvent).toHaveBeenCalledWith('evt-1', {
      venue: 'Royal Opera House, Mumbai',
      category: 'theatre',
      startsAt: new Date(2027, 1, 20, 18, 15).toISOString(),
    });
  });

  it('says so instead of calling the server when nothing was changed', async () => {
    const { user, onClose } = renderForm(event);

    await enter(user, 'Ticket price (₹)', '1499.00');
    await submit(user, 'Save changes');

    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent(
      'Nothing has changed yet.',
    );
    expect(updateEvent).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('[BR-1] shows a taken event code on its field', async () => {
    vi.mocked(updateEvent).mockRejectedValue(
      new ApiError(409, 'EVENT_CODE_TAKEN', 'server wording'),
    );
    const { user } = renderForm(event);

    await enter(user, 'Event code', 'CONC-2027-02');
    await submit(user, 'Save changes');

    expect(await screen.findByText('Another event already uses this event code.')).toBeVisible();
    expect(field('Event code')).toBeInvalid();
  });
});
