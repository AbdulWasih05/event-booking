import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './Toast';

function Trigger() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast.success('Booking confirmed')}>succeed</button>
      <button onClick={() => toast.error('Could not cancel the booking')}>fail</button>
    </>
  );
}

function renderToasts() {
  render(
    <ToastProvider>
      <Trigger />
    </ToastProvider>,
  );
}

// fireEvent, not userEvent: these tests drive fake timers, which userEvent's own delays would wait on.
function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('toasts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('announces a success message as a status', () => {
    renderToasts();

    click('succeed');

    expect(screen.getByRole('status')).toHaveTextContent('Booking confirmed');
  });

  it('announces an error message as an alert, stacked with the other toasts', () => {
    renderToasts();

    click('succeed');
    click('fail');

    expect(screen.getByRole('alert')).toHaveTextContent('Could not cancel the booking');
    expect(screen.getByRole('status')).toHaveTextContent('Booking confirmed');
  });

  it('dismisses a toast by itself after five seconds', () => {
    renderToasts();
    click('succeed');

    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(screen.getByRole('status')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('can be dismissed by hand', () => {
    renderToasts();
    click('succeed');

    click('Dismiss');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
