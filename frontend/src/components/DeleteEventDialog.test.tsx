import { screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { deleteEvent } from '../api/events';
import { makeEvent } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { DeleteEventDialog } from './DeleteEventDialog';

vi.mock('../api/events');

function renderDialog() {
  const onClose = vi.fn();
  const view = renderWithProviders(<DeleteEventDialog event={makeEvent()} onClose={onClose} />);
  return { ...view, onClose };
}

function dialog() {
  return screen.getByRole('dialog', { name: 'Delete this event?' });
}

function deleteButton() {
  return screen.getByRole('button', { name: 'Yes, delete event' });
}

describe('DeleteEventDialog', () => {
  it('names the event and deletes nothing until it is confirmed', async () => {
    vi.mocked(deleteEvent).mockResolvedValue(undefined);
    const { user, onClose } = renderDialog();

    expect(dialog()).toHaveTextContent('Indie Night (CONC-2027-01)');
    expect(deleteEvent).not.toHaveBeenCalled();

    await user.click(deleteButton());

    expect(await screen.findByRole('status')).toHaveTextContent('Deleted Indie Night.');
    expect(deleteEvent).toHaveBeenCalledWith('evt-1');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the event when the admin backs out', async () => {
    const { user, onClose } = renderDialog();

    await user.click(screen.getByRole('button', { name: 'Keep event' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(deleteEvent).not.toHaveBeenCalled();
  });

  it('[BR-13] explains in the dialog that an event with confirmed bookings cannot be deleted', async () => {
    vi.mocked(deleteEvent).mockRejectedValue(
      new ApiError(409, 'EVENT_HAS_BOOKINGS', 'server wording'),
    );
    const { user, onClose } = renderDialog();

    await user.click(deleteButton());

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'This event has confirmed bookings, so it cannot be deleted.',
    );
    expect(dialog()).toHaveTextContent('Indie Night (CONC-2027-01) was not deleted.');
    expect(screen.queryByRole('button', { name: 'Yes, delete event' })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('reports any other failure in an error toast and closes', async () => {
    vi.mocked(deleteEvent).mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'server wording'));
    const { user, onClose } = renderDialog();

    await user.click(deleteButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We could not find that. It may have been removed.',
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
