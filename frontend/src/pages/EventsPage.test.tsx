import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookTickets } from '../api/bookings';
import { ApiError } from '../api/client';
import { listEvents, searchEvents } from '../api/events';
import type { Booking } from '../api/types';
import { makeEvent, NOW } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { EventsPage } from './EventsPage';

vi.mock('../api/events');
vi.mock('../api/bookings');

const indieNight = makeEvent();
const jazz = makeEvent({
  id: 'evt-2',
  eventCode: 'CONC-2027-02',
  name: 'Jazz by the Lake',
  venue: 'Lakeside Amphitheatre, Pune',
  ticketPriceInPaise: 249900,
  seatsAvailable: 3,
});

function renderPage() {
  return renderWithProviders(<EventsPage now={NOW} />);
}

function card(name: string) {
  return screen.getByRole('article', { name });
}

function field(label: string) {
  return screen.getByLabelText(label);
}

function searchButton() {
  return screen.getByRole('button', { name: 'Search' });
}

describe('Events page: states', () => {
  it('shows a loading indicator until the events arrive', () => {
    vi.mocked(listEvents).mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByRole('status', { name: 'Loading events' })).toBeInTheDocument();
  });

  it('shows one card per upcoming event, in the order the server sent them', async () => {
    vi.mocked(listEvents).mockResolvedValue([indieNight, jazz]);
    renderPage();

    await screen.findByRole('article', { name: 'Indie Night' });
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Indie Night', 'Jazz by the Lake']);
    expect(card('Jazz by the Lake')).toHaveTextContent('Only 3 seats left');
    expect(searchEvents).not.toHaveBeenCalled();
  });

  it('says there are no upcoming events when the unfiltered list is empty', async () => {
    vi.mocked(listEvents).mockResolvedValue([]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'No upcoming events' })).toBeInTheDocument();
  });

  it('shows why loading failed and loads again on "Try again"', async () => {
    vi.mocked(listEvents).mockRejectedValueOnce(
      new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'),
    );
    vi.mocked(listEvents).mockResolvedValue([indieNight]);
    const { user } = renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('article', { name: 'Indie Night' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Events page: search and filters', () => {
  beforeEach(() => {
    vi.mocked(listEvents).mockResolvedValue([indieNight, jazz]);
  });

  it('searches with every filter, sending prices as integer paise and dates as the local day', async () => {
    vi.mocked(searchEvents).mockResolvedValue([jazz]);
    const { user } = renderPage();

    await user.type(field('Event name'), ' jazz ');
    await user.type(field('Venue'), 'pune');
    await user.selectOptions(field('Category'), 'Concert');
    await user.type(field('From date'), '2027-01-10');
    await user.type(field('To date'), '2027-01-20');
    await user.type(field('Min price (₹)'), '499.50');
    await user.type(field('Max price (₹)'), '2500');
    await user.click(searchButton());

    expect(await screen.findByRole('article', { name: 'Jazz by the Lake' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Indie Night' })).not.toBeInTheDocument();
    expect(searchEvents).toHaveBeenCalledTimes(1);
    expect(searchEvents).toHaveBeenCalledWith({
      name: 'jazz',
      venue: 'pune',
      category: 'concert',
      from: new Date(2027, 0, 10).toISOString(),
      to: new Date(2027, 0, 20, 23, 59, 59, 999).toISOString(),
      minPriceInPaise: 49950,
      maxPriceInPaise: 250000,
    });
  });

  it('sends only the filters that were filled in', async () => {
    vi.mocked(searchEvents).mockResolvedValue([jazz]);
    const { user } = renderPage();

    await user.type(field('Max price (₹)'), '0');
    await user.click(searchButton());

    await screen.findByRole('article', { name: 'Jazz by the Lake' });
    expect(searchEvents).toHaveBeenCalledWith({ maxPriceInPaise: 0 });
  });

  it('does not search until Search is pressed, and lists everything when no filter is set', async () => {
    const { user } = renderPage();

    await user.type(field('Event name'), 'jazz');
    await user.clear(field('Event name'));
    await user.click(searchButton());

    expect(await screen.findByRole('article', { name: 'Indie Night' })).toBeInTheDocument();
    expect(searchEvents).not.toHaveBeenCalled();
  });

  it('says no events match the filters, and Clear brings the full list back', async () => {
    vi.mocked(searchEvents).mockResolvedValue([]);
    const { user } = renderPage();

    await user.type(field('Event name'), 'opera');
    await user.click(searchButton());

    expect(
      await screen.findByRole('heading', { name: 'No events match your filters' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(await screen.findByRole('article', { name: 'Indie Night' })).toBeInTheDocument();
    expect(field('Event name')).toHaveValue('');
  });

  it('refuses a date range that ends before it starts, without asking the server', async () => {
    const { user } = renderPage();

    await user.type(field('From date'), '2027-02-01');
    await user.type(field('To date'), '2027-01-01');
    await user.click(searchButton());

    expect(field('From date')).toBeInvalid();
    expect(field('From date')).toHaveAccessibleDescription(
      'The from date must not be after the to date.',
    );
    expect(searchEvents).not.toHaveBeenCalled();
  });

  it('refuses a minimum price above the maximum, and a price that is not an amount', async () => {
    const { user } = renderPage();

    await user.type(field('Min price (₹)'), '500');
    await user.type(field('Max price (₹)'), '499.99');
    await user.click(searchButton());

    expect(field('Min price (₹)')).toHaveAccessibleDescription(
      'The minimum price must not be above the maximum.',
    );

    await user.clear(field('Min price (₹)'));
    await user.type(field('Min price (₹)'), '12.345');
    await user.click(searchButton());

    expect(field('Min price (₹)')).toHaveAccessibleDescription(
      'Enter an amount in rupees, like 499 or 499.50.',
    );
    expect(searchEvents).not.toHaveBeenCalled();
  });

  it('shows a filter the server refused next to its field', async () => {
    vi.mocked(searchEvents).mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'Invalid request', [
        { path: 'query.maxPriceInPaise', message: 'Too big: expected number to be <=2147483647' },
      ]),
    );
    const { user } = renderPage();

    await user.type(field('Max price (₹)'), '99999999999');
    await user.click(searchButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Check your filters');
    expect(field('Max price (₹)')).toBeInvalid();
    expect(field('Max price (₹)')).toHaveAccessibleDescription(
      'Too big: expected number to be <=2147483647',
    );
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});

describe('Events page: booking', () => {
  const booking: Booking = {
    id: 'bkg-9',
    userId: 'user-1',
    eventId: 'evt-1',
    tickets: 1,
    totalPriceInPaise: 149900,
    bookedAt: NOW.toISOString(),
    status: 'confirmed',
    cancelledAt: null,
  };

  async function openBookingDialog() {
    const view = renderPage();
    const indieCard = await screen.findByRole('article', { name: 'Indie Night' });
    await view.user.click(within(indieCard).getByRole('button', { name: 'Book tickets' }));
    return view;
  }

  it('books from a card, then closes the dialog and shows the refreshed seat count', async () => {
    vi.mocked(listEvents).mockResolvedValueOnce([indieNight]);
    vi.mocked(listEvents).mockResolvedValue([makeEvent({ seatsAvailable: 119 })]);
    vi.mocked(bookTickets).mockResolvedValue(booking);
    const { user } = await openBookingDialog();

    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    expect(await within(card('Indie Night')).findByText('119 seats left')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Booked 1 ticket for Indie Night.');
    expect(bookTickets).toHaveBeenCalledWith('evt-1', 1);
  });

  it('[BR-3] refreshes the stale seat count when the server says seats ran out', async () => {
    vi.mocked(listEvents).mockResolvedValueOnce([indieNight]);
    vi.mocked(listEvents).mockResolvedValue([makeEvent({ seatsAvailable: 2 })]);
    vi.mocked(bookTickets).mockRejectedValue(
      new ApiError(409, 'INSUFFICIENT_SEATS', 'Not enough seats'),
    );
    const { user } = await openBookingDialog();

    await user.clear(screen.getByLabelText('Number of tickets'));
    await user.type(screen.getByLabelText('Number of tickets'), '5');
    await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'Not enough seats are left for that many tickets.',
    );
    expect(await dialog.findByText('Only 2 seats are available.')).toBeInTheDocument();
    expect(within(card('Indie Night')).getByText('Only 2 seats left')).toBeInTheDocument();
  });

  it('closes the booking dialog on Escape and returns focus to the card button', async () => {
    vi.mocked(listEvents).mockResolvedValue([indieNight]);
    const { user } = await openBookingDialog();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(card('Indie Night')).getByRole('button', { name: 'Book tickets' })).toHaveFocus();
  });
});

describe('Events page: focus after a refused search', () => {
  it('moves the focus to the first invalid filter', async () => {
    vi.mocked(listEvents).mockResolvedValue([indieNight]);
    const { user } = renderPage();

    await user.type(field('Max price (₹)'), 'cheap');
    await user.click(searchButton());

    expect(field('Max price (₹)')).toHaveFocus();
  });
});
