import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { formatDateTime } from '../lib/format';
import { makeEvent, NOW } from '../test/fixtures';
import { EventCard } from './EventCard';

function renderCard(overrides: Parameters<typeof makeEvent>[0] = {}) {
  const event = makeEvent(overrides);
  render(<EventCard event={event} now={NOW} onBook={vi.fn()} />);
  return event;
}

describe('EventCard', () => {
  it('shows the name, category, venue, start time and price in INR', () => {
    const event = renderCard();

    const card = screen.getByRole('article', { name: 'Indie Night' });
    expect(card).toHaveTextContent('Concert');
    expect(card).toHaveTextContent('Blue Frog, Mumbai');
    expect(card).toHaveTextContent(formatDateTime(event.startsAt));
    expect(card).toHaveTextContent('₹1,499');
  });

  it('shows a ticket that costs nothing as "Free"', () => {
    renderCard({ ticketPriceInPaise: 0 });

    expect(screen.getByRole('article')).toHaveTextContent('Free');
  });

  it.each([
    [120, '120 seats left'],
    [11, '11 seats left'],
    [10, 'Only 10 seats left'],
    [1, 'Only 1 seat left'],
  ])('with %i seats says "%s"', (seatsAvailable, text) => {
    renderCard({ seatsAvailable });

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('says "Sold out" in words when no seats are left', () => {
    renderCard({ seatsAvailable: 0 });

    expect(screen.getByRole('article')).toHaveTextContent('Sold out');
    expect(screen.queryByText(/seats? left/)).not.toBeInTheDocument();
  });
});
