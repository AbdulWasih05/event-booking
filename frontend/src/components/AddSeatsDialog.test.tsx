import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { addSeats } from '../api/events';
import { makeEvent } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { AddSeatsDialog } from './AddSeatsDialog';

vi.mock('../api/events');

function renderDialog() {
  const onClose = vi.fn();
  const view = renderWithProviders(
    <AddSeatsDialog event={makeEvent({ seatsAvailable: 120 })} onClose={onClose} />,
  );
  return { ...view, onClose };
}

function seatsField() {
  return screen.getByLabelText('Seats to add');
}

function addButton() {
  return screen.getByRole('button', { name: 'Add seats' });
}

describe('AddSeatsDialog', () => {
  it('is named after the event and shows the total the event will have', async () => {
    const { user } = renderDialog();

    const dialog = screen.getByRole('dialog', { name: 'Add seats to Indie Night' });
    expect(dialog).toHaveTextContent('120 seats available now');

    await user.type(seatsField(), '50');

    expect(dialog).toHaveTextContent(/New total\s*170 seats/);
  });

  it.each([
    ['', 'Enter how many seats to add.'],
    ['0', 'Add at least 1 seat.'],
    ['1.5', 'Enter a whole number of seats.'],
    ['ten', 'Enter a whole number of seats.'],
    ['999990', 'An event can hold at most 10,00,000 seats.'],
  ])('[BR-10] refuses "%s" inline and adds nothing', async (seats, message) => {
    const { user } = renderDialog();

    if (seats !== '') await user.type(seatsField(), seats);
    await user.click(addButton());

    expect(seatsField()).toBeInvalid();
    expect(seatsField()).toHaveAccessibleDescription(message);
    expect(seatsField()).toHaveFocus();
    expect(addSeats).not.toHaveBeenCalled();
  });

  it('adds the seats, confirms with a toast and closes', async () => {
    vi.mocked(addSeats).mockResolvedValue(makeEvent({ seatsAvailable: 170 }));
    const { user, onClose } = renderDialog();

    await user.type(seatsField(), '50');
    await user.click(addButton());

    expect(await screen.findByRole('status')).toHaveTextContent('Added 50 seats to Indie Night.');
    expect(addSeats).toHaveBeenCalledWith('evt-1', 50);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('says why adding failed inside the dialog and stays open to try again', async () => {
    vi.mocked(addSeats).mockRejectedValue(
      new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'),
    );
    const { user, onClose } = renderDialog();

    await user.type(seatsField(), '50');
    await user.click(addButton());

    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    expect(dialog.getByLabelText('Seats to add')).toHaveValue('50');
    expect(onClose).not.toHaveBeenCalled();
  });
});
