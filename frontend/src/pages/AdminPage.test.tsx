import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { addSeats, deleteEvent, listEvents, updateEvent } from '../api/events';
import { formatDateTime } from '../lib/format';
import { makeEvent } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { AdminPage } from './AdminPage';

vi.mock('../api/events');

const indieNight = makeEvent();
const summit = makeEvent({
  id: 'evt-2',
  eventCode: 'CONF-2027-01',
  name: 'Software Craft Summit',
  venue: 'Convention Centre, Pune',
  category: 'conference',
  ticketPriceInPaise: 0,
  seatsAvailable: 0,
});

function renderPage() {
  return renderWithProviders(<AdminPage />);
}

async function findRow(eventName: string) {
  const cell = await screen.findByRole('rowheader', { name: eventName });
  return within(cell.closest('tr')!);
}

describe('Admin page: states', () => {
  it('shows a loading indicator until the events arrive', () => {
    vi.mocked(listEvents).mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByRole('status', { name: 'Loading events' })).toBeInTheDocument();
  });

  it('says there are no upcoming events and still offers to create one', async () => {
    vi.mocked(listEvents).mockResolvedValue([]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'No upcoming events' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New event' })).toBeEnabled();
  });

  it('shows why loading failed and loads again on "Try again"', async () => {
    vi.mocked(listEvents).mockRejectedValueOnce(
      new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'),
    );
    vi.mocked(listEvents).mockResolvedValue([indieNight]);
    const { user } = renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('rowheader', { name: 'Indie Night' })).toBeInTheDocument();
  });
});

describe('Admin page: events table', () => {
  it('lists each upcoming event with its code, category, venue, start, price and seats', async () => {
    vi.mocked(listEvents).mockResolvedValue([indieNight, summit]);
    renderPage();

    const indie = (await screen.findByRole('rowheader', { name: 'Indie Night' })).closest('tr');
    expect(indie).toHaveTextContent('CONC-2027-01');
    expect(indie).toHaveTextContent('Concert');
    expect(indie).toHaveTextContent('Blue Frog, Mumbai');
    expect(indie).toHaveTextContent(formatDateTime(indieNight.startsAt));
    expect(indie).toHaveTextContent('₹1,499');
    expect(indie).toHaveTextContent('120');

    const free = screen.getByRole('rowheader', { name: 'Software Craft Summit' }).closest('tr');
    expect(free).toHaveTextContent('Free');
    expect(free).toHaveTextContent('Sold out');
    expect(screen.getAllByRole('rowheader')).toHaveLength(2);
  });

  it('keeps the table in a region that a keyboard user can scroll sideways', async () => {
    vi.mocked(listEvents).mockResolvedValue([indieNight]);
    renderPage();

    const region = await screen.findByRole('region', { name: 'Events table' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(within(region).getByRole('table')).toBeInTheDocument();
  });
});

describe('Admin page: summary', () => {
  /** The number shown on the stat tile with this label. */
  async function stat(label: string) {
    const tile = (await screen.findByText(label)).closest('div')!;
    return within(tile).getByRole('definition').textContent;
  }

  it('counts the events listed, the seats left across them and the events sold out', async () => {
    const final = makeEvent({ id: 'evt-3', eventCode: 'SPRT-2027-01', seatsAvailable: 5000 });
    vi.mocked(listEvents).mockResolvedValue([indieNight, summit, final]);
    renderPage();

    expect(await stat('Events listed')).toBe('3');
    expect(await stat('Seats left in total')).toBe('5,120');
    expect(await stat('Events sold out')).toBe('1');
  });

  it('recounts the seats when the list changes', async () => {
    vi.mocked(listEvents)
      .mockResolvedValueOnce([indieNight])
      .mockResolvedValue([{ ...indieNight, seatsAvailable: 150 }]);
    vi.mocked(addSeats).mockResolvedValue({ ...indieNight, seatsAvailable: 150 });
    const { user } = renderPage();

    expect(await stat('Seats left in total')).toBe('120');
    await user.click(await screen.findByRole('button', { name: 'Add seats to Indie Night' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Add seats to Indie Night' }));
    await user.type(dialog.getByLabelText('Seats to add'), '30');
    await user.click(dialog.getByRole('button', { name: 'Add seats' }));

    await waitFor(async () => expect(await stat('Seats left in total')).toBe('150'));
  });

  it('shows no summary while there is nothing to summarise', async () => {
    vi.mocked(listEvents).mockResolvedValue([]);
    renderPage();

    await screen.findByRole('heading', { name: 'No upcoming events' });
    expect(screen.queryByText('Events listed')).not.toBeInTheDocument();
  });
});

describe('Admin page: actions', () => {
  it('opens an empty form from "New event"', async () => {
    vi.mocked(listEvents).mockResolvedValue([indieNight]);
    const { user } = renderPage();

    await user.click(screen.getByRole('button', { name: 'New event' }));

    const dialog = screen.getByRole('dialog', { name: 'New event' });
    expect(within(dialog).getByLabelText('Name')).toHaveValue('');
  });

  it('opens the form filled in with the row’s event from "Edit"', async () => {
    vi.mocked(listEvents).mockResolvedValue([indieNight, summit]);
    const { user } = renderPage();

    const row = await findRow('Software Craft Summit');
    await user.click(row.getByRole('button', { name: 'Edit Software Craft Summit' }));

    const dialog = screen.getByRole('dialog', { name: 'Edit event' });
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Software Craft Summit');
  });

  it('opens the add-seats dialog for the row’s event', async () => {
    vi.mocked(listEvents).mockResolvedValue([indieNight]);
    const { user } = renderPage();

    const row = await findRow('Indie Night');
    await user.click(row.getByRole('button', { name: 'Add seats to Indie Night' }));

    expect(screen.getByRole('dialog', { name: 'Add seats to Indie Night' })).toBeInTheDocument();
  });

  it('deletes after a confirmation and shows the refreshed list', async () => {
    vi.mocked(listEvents).mockResolvedValueOnce([indieNight, summit]);
    vi.mocked(listEvents).mockResolvedValue([summit]);
    vi.mocked(deleteEvent).mockResolvedValue(undefined);
    const { user } = renderPage();

    const row = await findRow('Indie Night');
    await user.click(row.getByRole('button', { name: 'Delete Indie Night' }));
    expect(deleteEvent).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog', { name: 'Delete this event?' });
    await user.click(within(dialog).getByRole('button', { name: 'Yes, delete event' }));

    await waitFor(() =>
      expect(screen.queryByRole('rowheader', { name: 'Indie Night' })).not.toBeInTheDocument(),
    );
    expect(deleteEvent).toHaveBeenCalledWith('evt-1');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Software Craft Summit' })).toBeInTheDocument();
  });

  it('shows the new seat count after adding seats', async () => {
    const withMoreSeats = { ...indieNight, seatsAvailable: 150 };
    vi.mocked(listEvents).mockResolvedValueOnce([indieNight]);
    vi.mocked(listEvents).mockResolvedValue([withMoreSeats]);
    vi.mocked(addSeats).mockResolvedValue(withMoreSeats);
    const { user } = renderPage();

    const row = await findRow('Indie Night');
    expect(row.getByText('120')).toBeInTheDocument();
    await user.click(row.getByRole('button', { name: 'Add seats to Indie Night' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Add seats to Indie Night' }));
    await user.type(dialog.getByLabelText('Seats to add'), '30');
    await user.click(dialog.getByRole('button', { name: 'Add seats' }));

    expect(await row.findByText('150')).toBeInTheDocument();
    expect(addSeats).toHaveBeenCalledWith('evt-1', 30);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the edited event', async () => {
    const renamed = { ...indieNight, name: 'Indie Night Live' };
    vi.mocked(listEvents).mockResolvedValueOnce([indieNight]);
    vi.mocked(listEvents).mockResolvedValue([renamed]);
    vi.mocked(updateEvent).mockResolvedValue(renamed);
    const { user } = renderPage();

    const row = await findRow('Indie Night');
    await user.click(row.getByRole('button', { name: 'Edit Indie Night' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Edit event' }));
    await user.type(dialog.getByLabelText('Name'), ' Live');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('rowheader', { name: 'Indie Night Live' })).toBeInTheDocument();
    expect(updateEvent).toHaveBeenCalledWith('evt-1', { name: 'Indie Night Live' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
