import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listMyBookings } from '../api/bookings';
import { listEvents } from '../api/events';
import { adminUser, demoUser } from '../test/fixtures';
import { renderApp } from '../test/render';

vi.mock('../api/events');
vi.mock('../api/bookings');

beforeEach(() => {
  vi.mocked(listEvents).mockResolvedValue([]);
  vi.mocked(listMyBookings).mockResolvedValue([]);
});

const userSession = { user: demoUser, token: 'user-token' };
const adminSession = { user: adminUser, token: 'admin-token' };

function topBar() {
  return within(screen.getByRole('banner'));
}

describe('top bar', () => {
  it.each([
    ['/', userSession, 'Events'],
    ['/bookings', userSession, 'My Bookings'],
    ['/admin', adminSession, 'Admin'],
    ['/login', undefined, 'Log in'],
    ['/register', undefined, 'Register'],
    ['/no-such-page', userSession, 'Not found'],
  ])('names the page at %s in the crumb beside the brand', (route, session, crumb) => {
    renderApp({ route, session });

    expect(topBar().getByTestId('crumb')).toHaveTextContent(crumb);
  });

  it('follows the page when the visitor moves through the links', async () => {
    const { user } = renderApp({ session: userSession });

    await user.click(topBar().getByRole('link', { name: 'My Bookings' }));

    expect(topBar().getByTestId('crumb')).toHaveTextContent('My Bookings');
  });

  it('links the brand to the events page', () => {
    renderApp({ route: '/bookings', session: userSession });

    expect(topBar().getByRole('link', { name: 'Stagepass, home' })).toHaveAttribute('href', '/');
  });

  it('offers the theme toggle to an anonymous visitor and to a logged-in user', () => {
    const anonymous = renderApp({ route: '/login' });
    expect(topBar().getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
    anonymous.unmount();

    renderApp({ session: userSession });
    expect(topBar().getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
  });
});
