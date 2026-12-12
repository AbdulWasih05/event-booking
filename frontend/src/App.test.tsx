import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listMyBookings } from './api/bookings';
import { listEvents } from './api/events';
import { loadSession } from './auth/session';
import { adminUser, demoUser } from './test/fixtures';
import { renderApp } from './test/render';

vi.mock('./api/events');
vi.mock('./api/bookings');

// The pages behind the guards load their data on arrival: give them an empty, successful answer.
beforeEach(() => {
  vi.mocked(listEvents).mockResolvedValue([]);
  vi.mocked(listMyBookings).mockResolvedValue([]);
});

const userSession = { user: demoUser, token: 'user-token' };
const adminSession = { user: adminUser, token: 'admin-token' };

function heading(name: string) {
  return screen.getByRole('heading', { level: 1, name });
}

function mainNav() {
  return within(screen.getByRole('navigation', { name: 'Main' }));
}

describe('route guards', () => {
  it.each(['/', '/bookings', '/admin'])(
    'redirects an anonymous visitor from %s to login',
    (route) => {
      renderApp({ route });

      expect(heading('Log in')).toBeInTheDocument();
    },
  );

  it('shows the events page to a logged-in user', () => {
    renderApp({ route: '/', session: userSession });

    expect(heading('Upcoming events')).toBeInTheDocument();
  });

  it('shows the bookings page to a logged-in user', () => {
    renderApp({ route: '/bookings', session: userSession });

    expect(heading('My bookings')).toBeInTheDocument();
  });

  it('[BR-9] sends a USER away from /admin to the events page', () => {
    renderApp({ route: '/admin', session: userSession });

    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument();
    expect(heading('Upcoming events')).toBeInTheDocument();
  });

  it('lets an ADMIN reach /admin', () => {
    renderApp({ route: '/admin', session: adminSession });

    expect(heading('Manage events')).toBeInTheDocument();
  });

  it('shows a Not Found page for an unknown path', () => {
    renderApp({ route: '/no-such-page', session: userSession });

    expect(heading('Page not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to events' })).toHaveAttribute('href', '/');
  });
});

describe('header navigation', () => {
  it('shows a USER the Events and My Bookings links and their name, but no Admin link', () => {
    renderApp({ session: userSession });

    expect(mainNav().getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/');
    expect(mainNav().getByRole('link', { name: 'My Bookings' })).toHaveAttribute(
      'href',
      '/bookings',
    );
    expect(mainNav().queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    expect(screen.getByText('Demo User')).toBeInTheDocument();
  });

  it('shows an ADMIN the Admin link', () => {
    renderApp({ session: adminSession });

    expect(mainNav().getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  });

  it('marks the link of the current page', () => {
    renderApp({ route: '/bookings', session: userSession });

    expect(mainNav().getByRole('link', { name: 'My Bookings' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(mainNav().getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
  });

  it('shows an anonymous visitor no navigation and no Log out button', () => {
    renderApp({ route: '/login' });

    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  });

  it('moves between pages through the links', async () => {
    const { user } = renderApp({ session: adminSession });

    await user.click(mainNav().getByRole('link', { name: 'My Bookings' }));
    expect(heading('My bookings')).toBeInTheDocument();

    await user.click(mainNav().getByRole('link', { name: 'Admin' }));
    expect(heading('Manage events')).toBeInTheDocument();
  });
});

describe('logging out', () => {
  it('clears the session and returns to login', async () => {
    const { user } = renderApp({ session: userSession });

    await user.click(screen.getByRole('button', { name: 'Log out' }));

    expect(heading('Log in')).toBeInTheDocument();
    expect(loadSession()).toBeNull();
    expect(screen.queryByText('Demo User')).not.toBeInTheDocument();
  });
});

describe('page titles', () => {
  it.each([
    ['/login', undefined, 'Log in · Stagepass'],
    ['/register', undefined, 'Create your account · Stagepass'],
    ['/', userSession, 'Upcoming events · Stagepass'],
    ['/bookings', userSession, 'My bookings · Stagepass'],
    ['/admin', adminSession, 'Manage events · Stagepass'],
    ['/no-such-page', userSession, 'Page not found · Stagepass'],
  ])('names the browser tab after the page at %s', (route, session, title) => {
    renderApp({ route, session });

    expect(document.title).toBe(title);
  });
});
