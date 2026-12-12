import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cancelBooking, listMyBookings } from '../api/bookings';
import { ApiError } from '../api/client';
import { formatDateTime } from '../lib/format';
import { makeBooking, NOW } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { MyBookingsPage } from './MyBookingsPage';

vi.mock('../api/bookings');

const STARTED = '2026-12-12T09:59:00.000Z'; // one minute before NOW

const upcoming = makeBooking();
const cancelled = makeBooking({
  id: 'bkg-2',
  status: 'cancelled',
  cancelledAt: '2026-12-11T08:00:00.000Z',
  event: { ...upcoming.event, id: 'evt-2', name: 'Jazz by the Lake' },
});
const started = makeBooking({
  id: 'bkg-3',
  event: { ...upcoming.event, id: 'evt-3', name: 'Monsoon Marathon', startsAt: STARTED },
});

function renderPage() {
  return renderWithProviders(<MyBookingsPage now={NOW} />);
}

function bookingCard(eventName: string) {
  return within(screen.getByRole('article', { name: eventName }));
}

async function findBookingCard(eventName: string) {
  return within(await screen.findByRole('article', { name: eventName }));
}

describe('My Bookings page: states', () => {
  it('shows a loading indicator until the bookings arrive', () => {
    vi.mocked(listMyBookings).mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByRole('status', { name: 'Loading your bookings' })).toBeInTheDocument();
  });

  it('invites a user with no bookings to browse the events', async () => {
    vi.mocked(listMyBookings).mockResolvedValue([]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'No bookings yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/');
  });

  it('shows why loading failed and loads again on "Try again"', async () => {
    vi.mocked(listMyBookings).mockRejectedValueOnce(
      new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'),
    );
    vi.mocked(listMyBookings).mockResolvedValue([upcoming]);
    const { user } = renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Indie Night' })).toBeInTheDocument();
  });
});

describe('My Bookings page: list', () => {
  it('shows each booking with its event, tickets, amount paid and dates, in the server order', async () => {
    vi.mocked(listMyBookings).mockResolvedValue([upcoming, cancelled]);
    renderPage();

    const indie = await screen.findByRole('article', { name: 'Indie Night' });
    expect(indie).toHaveTextContent('Blue Frog, Mumbai');
    expect(indie).toHaveTextContent(formatDateTime(upcoming.event.startsAt));
    expect(indie).toHaveTextContent('2 tickets');
    expect(indie).toHaveTextContent('₹2,998');
    expect(indie).toHaveTextContent(`Booked on ${formatDateTime(upcoming.bookedAt)}`);
    expect(indie).toHaveTextContent('Confirmed');
    expect(indie).not.toHaveTextContent('Cancelled');

    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Indie Night', 'Jazz by the Lake']);
  });

  it('marks a cancelled booking in words, with the time it was cancelled', async () => {
    vi.mocked(listMyBookings).mockResolvedValue([cancelled]);
    renderPage();

    const card = await screen.findByRole('article', { name: 'Jazz by the Lake' });
    expect(card).toHaveTextContent(`Cancelled on ${formatDateTime('2026-12-11T08:00:00.000Z')}`);
    expect(card).not.toHaveTextContent('Confirmed');
  });
});

describe('My Bookings page: Cancel button', () => {
  it('[BR-7] offers Cancel only for a confirmed booking whose event has not started', async () => {
    vi.mocked(listMyBookings).mockResolvedValue([upcoming, cancelled, started]);
    renderPage();

    const confirmedUpcoming = await findBookingCard('Indie Night');
    expect(confirmedUpcoming.getByRole('button', { name: 'Cancel booking' })).toBeEnabled();
    expect(bookingCard('Jazz by the Lake').queryByRole('button')).not.toBeInTheDocument();
    expect(bookingCard('Monsoon Marathon').queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Monsoon Marathon' })).toHaveTextContent(
      'Event has started',
    );
  });
});

describe('My Bookings page: cancelling', () => {
  async function openConfirmation() {
    const view = renderPage();
    const card = await findBookingCard('Indie Night');
    await view.user.click(card.getByRole('button', { name: 'Cancel booking' }));
    return view;
  }

  it('asks first, then cancels, confirms with a toast and shows the refreshed list', async () => {
    vi.mocked(listMyBookings).mockResolvedValueOnce([upcoming]);
    vi.mocked(listMyBookings).mockResolvedValue([
      { ...upcoming, status: 'cancelled', cancelledAt: NOW.toISOString() },
    ]);
    vi.mocked(cancelBooking).mockResolvedValue({ ...upcoming, status: 'cancelled' });
    const { user } = await openConfirmation();

    const dialog = screen.getByRole('dialog', { name: 'Cancel this booking?' });
    expect(dialog).toHaveTextContent('2 tickets for Indie Night');
    expect(cancelBooking).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Yes, cancel booking' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Booking cancelled.');
    expect(cancelBooking).toHaveBeenCalledWith('bkg-1');
    expect(await bookingCard('Indie Night').findByText('Cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
  });

  it('keeps the booking when the user backs out of the confirmation', async () => {
    vi.mocked(listMyBookings).mockResolvedValue([upcoming]);
    const { user } = await openConfirmation();

    await user.click(screen.getByRole('button', { name: 'Keep booking' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cancelBooking).not.toHaveBeenCalled();
  });

  it.each([
    ['BOOKING_ALREADY_CANCELLED', 'This booking has already been cancelled.'],
    ['EVENT_ALREADY_STARTED', 'This event has already started.'],
  ])(
    '[BR-7][BR-8] explains a refused cancel (%s) and refreshes the list',
    async (code, message) => {
      vi.mocked(listMyBookings).mockResolvedValue([upcoming]);
      vi.mocked(cancelBooking).mockRejectedValue(new ApiError(409, code, 'server wording'));
      const { user } = await openConfirmation();

      await user.click(screen.getByRole('button', { name: 'Yes, cancel booking' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      await waitFor(() => expect(listMyBookings).toHaveBeenCalledTimes(2));
    },
  );

  describe('when the event starts while the page is open', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('[BR-7] withdraws Cancel once the server refuses with EVENT_ALREADY_STARTED', async () => {
      // Only the clock is faked, not the timers, so user-event and the queries run as usual.
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);
      const startsSoon = makeBooking({
        event: { ...upcoming.event, startsAt: '2026-12-12T10:00:05.000Z' },
      });
      vi.mocked(listMyBookings).mockResolvedValue([startsSoon]);
      vi.mocked(cancelBooking).mockRejectedValue(
        new ApiError(409, 'EVENT_ALREADY_STARTED', 'server wording'),
      );
      // No `now` prop: the page reads the real (here: faked) clock, as it does in the browser.
      const { user } = renderWithProviders(<MyBookingsPage />);
      const card = await findBookingCard('Indie Night');
      await user.click(card.getByRole('button', { name: 'Cancel booking' }));

      vi.setSystemTime('2026-12-12T10:00:06.000Z');
      await user.click(screen.getByRole('button', { name: 'Yes, cancel booking' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('This event has already started.');
      expect(await card.findByText('Event has started')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
    });
  });
});
