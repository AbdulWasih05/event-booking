import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { bookTickets } from '../api/bookings';
import { ApiError } from '../api/client';
import type { Booking } from '../api/types';
import { makeEvent } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { BookingDialog } from './BookingDialog';

vi.mock('../api/bookings');

const confirmedBooking: Booking = {
  id: 'bkg-9',
  userId: 'user-1',
  eventId: 'evt-1',
  tickets: 2,
  totalPriceInPaise: 299800,
  bookedAt: '2026-12-12T10:00:00.000Z',
  status: 'confirmed',
  cancelledAt: null,
};

function renderDialog(seatsAvailable = 5) {
  const onClose = vi.fn();
  const view = renderWithProviders(
    <BookingDialog event={makeEvent({ seatsAvailable })} onClose={onClose} />,
  );
  return { ...view, onClose };
}

function quantityField() {
  return screen.getByLabelText('Number of tickets');
}

function confirmButton() {
  return screen.getByRole('button', { name: 'Confirm booking' });
}

async function enterQuantity(user: ReturnType<typeof renderDialog>['user'], quantity: string) {
  await user.clear(quantityField());
  if (quantity !== '') await user.type(quantityField(), quantity);
}

describe('BookingDialog', () => {
  it('opens as a dialog named after the event, with one ticket chosen and its price as the total', () => {
    renderDialog();

    expect(
      screen.getByRole('dialog', { name: 'Book tickets for Indie Night' }),
    ).toBeInTheDocument();
    expect(quantityField()).toHaveValue('1');
    expect(screen.getByRole('dialog')).toHaveTextContent(/Total\s*₹1,499/);
    expect(confirmButton()).toBeEnabled();
  });

  it('keeps the total at price x quantity as the quantity changes', async () => {
    const { user } = renderDialog();

    await enterQuantity(user, '3');

    expect(screen.getByRole('dialog')).toHaveTextContent(/Total\s*₹4,497/);
  });

  it.each([
    ['', 'Enter how many tickets you want.'],
    ['0', 'Book at least 1 ticket.'],
    ['1.5', 'Enter a whole number of tickets.'],
    ['two', 'Enter a whole number of tickets.'],
    ['6', 'Only 5 seats are available.'],
  ])(
    '[BR-2][BR-3] refuses the quantity "%s" inline and blocks the booking',
    async (quantity, message) => {
      const { user } = renderDialog(5);

      await enterQuantity(user, quantity);

      expect(quantityField()).toBeInvalid();
      expect(quantityField()).toHaveAccessibleDescription(message);
      expect(confirmButton()).toBeDisabled();
      expect(screen.getByRole('dialog')).toHaveTextContent(/Total\s*—/);
      expect(bookTickets).not.toHaveBeenCalled();
    },
  );

  it('accepts every seat that is left', async () => {
    const { user } = renderDialog(5);

    await enterQuantity(user, '5');

    expect(quantityField()).toBeValid();
    expect(confirmButton()).toBeEnabled();
  });

  it('books the chosen quantity, confirms with a toast and closes', async () => {
    vi.mocked(bookTickets).mockResolvedValue(confirmedBooking);
    const { user, onClose } = renderDialog();

    await enterQuantity(user, '2');
    await user.click(confirmButton());

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booked 2 tickets for Indie Night.',
    );
    expect(bookTickets).toHaveBeenCalledWith('evt-1', 2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('cannot be submitted twice while the booking is pending', async () => {
    vi.mocked(bookTickets).mockReturnValue(new Promise(() => {}));
    const { user } = renderDialog();

    await user.click(confirmButton());

    expect(confirmButton()).toBeDisabled();
    expect(bookTickets).toHaveBeenCalledTimes(1);
  });

  it('cannot be closed while the booking is pending', async () => {
    vi.mocked(bookTickets).mockReturnValue(new Promise(() => {}));
    const { user, onClose } = renderDialog();

    await user.click(confirmButton());
    await user.keyboard('{Escape}');

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    [409, 'INSUFFICIENT_SEATS', 'Not enough seats are left for that many tickets.'],
    [409, 'EVENT_ALREADY_STARTED', 'This event has already started.'],
    [403, 'FORBIDDEN', 'You do not have permission to do that.'],
  ])(
    'shows a refused booking (%i %s) in the dialog and stays open',
    async (status, code, message) => {
      vi.mocked(bookTickets).mockRejectedValue(new ApiError(status, code, 'server wording'));
      const { user, onClose } = renderDialog();

      await user.click(confirmButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(onClose).not.toHaveBeenCalled();
      expect(confirmButton()).toBeEnabled();
    },
  );

  it('closes without booking from the Cancel button', async () => {
    const { user, onClose } = renderDialog();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(bookTickets).not.toHaveBeenCalled();
  });
});
