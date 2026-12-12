import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeEvent, NOW } from '../test/fixtures';
import { BookButton } from './BookButton';

describe('BookButton', () => {
  it('is enabled as "Book tickets" for an upcoming event with seats, and reports the click', async () => {
    const onBook = vi.fn();
    render(<BookButton event={makeEvent()} now={NOW} onBook={onBook} />);

    const button = screen.getByRole('button', { name: 'Book tickets' });
    expect(button).toBeEnabled();
    await userEvent.setup().click(button);

    expect(onBook).toHaveBeenCalledTimes(1);
  });

  it('is disabled and says "Sold out" when no seats are left', () => {
    render(<BookButton event={makeEvent({ seatsAvailable: 0 })} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Book tickets' })).not.toBeInTheDocument();
  });

  it('[BR-4] is disabled and says "Already started" once the start time is reached', () => {
    const event = makeEvent({ startsAt: NOW.toISOString() });
    render(<BookButton event={event} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Already started' })).toBeDisabled();
  });

  it('says "Already started" rather than "Sold out" when both are true', () => {
    const event = makeEvent({ startsAt: '2026-12-01T10:00:00.000Z', seatsAvailable: 0 });
    render(<BookButton event={event} now={NOW} onBook={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Already started' })).toBeDisabled();
  });
});
