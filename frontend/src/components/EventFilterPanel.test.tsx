import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventFilterPanel } from './EventFilterPanel';

const HIDDEN_LABELS = ['From date', 'To date', 'Min price (₹)', 'Max price (₹)'];

function renderPanel(serverErrors = {}) {
  const onApply = vi.fn();
  render(<EventFilterPanel onApply={onApply} serverErrors={serverErrors} />);
  return { user: userEvent.setup(), onApply };
}

function moreFilters() {
  return screen.getByRole('button', { name: 'More filters' });
}

describe('EventFilterPanel: More filters', () => {
  it('starts with the date and price filters tucked away, and the everyday ones in view', () => {
    renderPanel();

    expect(screen.getByLabelText('Event name')).toBeInTheDocument();
    expect(screen.getByLabelText('Venue')).toBeInTheDocument();
    expect(screen.getByLabelText('Category')).toBeInTheDocument();
    expect(moreFilters()).toHaveAttribute('aria-expanded', 'false');
    for (const label of HIDDEN_LABELS) {
      expect(screen.queryByLabelText(label)).not.toBeInTheDocument();
    }
  });

  it('shows the date and price filters when opened, and hides them again when closed', async () => {
    const { user } = renderPanel();

    await user.click(moreFilters());

    expect(moreFilters()).toHaveAttribute('aria-expanded', 'true');
    for (const label of HIDDEN_LABELS) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }

    await user.click(moreFilters());

    expect(moreFilters()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('From date')).not.toBeInTheDocument();
  });

  it('stays open while one of its filters is set, and says why it cannot be closed', async () => {
    const { user } = renderPanel();
    await user.click(moreFilters());
    await user.type(screen.getByLabelText('Max price (₹)'), '500');

    await user.click(moreFilters());

    expect(moreFilters()).toHaveAttribute('aria-expanded', 'true');
    expect(moreFilters()).toHaveAttribute('aria-disabled', 'true');
    expect(moreFilters()).toHaveAttribute('title', 'Clear the date and price filters to hide them');
    expect(screen.getByLabelText('Max price (₹)')).toHaveValue('500');
  });

  it('is open when the server refused one of its filters', () => {
    renderPanel({ maxPrice: 'Too big' });

    expect(moreFilters()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Max price (₹)')).toHaveAccessibleDescription('Too big');
  });

  it('Clear empties its filters and lets it close again', async () => {
    const { user, onApply } = renderPanel();
    await user.click(moreFilters());
    await user.type(screen.getByLabelText('Min price (₹)'), '100');

    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(onApply).toHaveBeenLastCalledWith({});
    expect(moreFilters()).not.toHaveAttribute('aria-disabled');
    await user.click(moreFilters());
    expect(screen.queryByLabelText('Min price (₹)')).not.toBeInTheDocument();
  });
});

describe('EventFilterPanel: category chips', () => {
  function chip(name: string) {
    return screen.getByRole('button', { name });
  }

  it('starts on "All"', () => {
    renderPanel();

    expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Concerts')).toHaveAttribute('aria-pressed', 'false');
  });

  it('searches for a category as soon as its chip is clicked, and shows it in the select too', async () => {
    const { user, onApply } = renderPanel();

    await user.click(chip('Sports'));

    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply).toHaveBeenCalledWith({ category: 'sports' });
    expect(chip('Sports')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('All')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('Category')).toHaveValue('sports');
  });

  it('keeps the other filters that are filled in', async () => {
    const { user, onApply } = renderPanel();
    await user.type(screen.getByLabelText('Venue'), 'pune');

    await user.click(chip('Theatre'));

    expect(onApply).toHaveBeenCalledWith({ venue: 'pune', category: 'theatre' });
  });

  it('"All" drops the category again', async () => {
    const { user, onApply } = renderPanel();
    await user.click(chip('Concerts'));

    await user.click(chip('All'));

    expect(onApply).toHaveBeenLastCalledWith({});
    expect(chip('All')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Category')).toHaveValue('');
  });

  it('follows the select', async () => {
    const { user } = renderPanel();

    await user.selectOptions(screen.getByLabelText('Category'), 'Conference');

    expect(chip('Conferences')).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not search while another filter is invalid, and marks that filter', async () => {
    const { user, onApply } = renderPanel();
    await user.click(moreFilters());
    await user.type(screen.getByLabelText('Min price (₹)'), 'cheap');

    await user.click(chip('Sports'));

    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Min price (₹)')).toBeInvalid();
  });
});
