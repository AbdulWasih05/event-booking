import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { listMyBookings } from '../api/bookings';
import { ApiError } from '../api/client';
import { listEvents } from '../api/events';
import { loadSession } from '../auth/session';
import { adminUser, demoUser } from '../test/fixtures';
import { renderApp } from '../test/render';

vi.mock('../api/auth');

vi.mock('../api/events');
vi.mock('../api/bookings');

// The pages behind the guards load their data on arrival: give them an empty, successful answer.
beforeEach(() => {
  vi.mocked(listEvents).mockResolvedValue([]);
  vi.mocked(listMyBookings).mockResolvedValue([]);
});

const session = { user: demoUser, token: 'user-token' };

function emailField() {
  return screen.getByLabelText('Email');
}

function passwordField() {
  return screen.getByLabelText('Password');
}

function submitButton() {
  return screen.getByRole('button', { name: 'Log in' });
}

async function fillAndSubmit(user: ReturnType<typeof renderApp>['user']) {
  await user.type(emailField(), 'user@example.com');
  await user.type(passwordField(), 'User@12345');
  await user.click(submitButton());
}

describe('Login page', () => {
  it('shows an inline error for each invalid field and does not call the server', async () => {
    const { user } = renderApp({ route: '/login' });

    await user.type(emailField(), 'not-an-email');
    await user.click(submitButton());

    expect(emailField()).toBeInvalid();
    expect(emailField()).toHaveAccessibleDescription('Enter a valid email address.');
    expect(passwordField()).toBeInvalid();
    expect(passwordField()).toHaveAccessibleDescription('Enter your password.');
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('asks for the email when it is empty', async () => {
    const { user } = renderApp({ route: '/login' });

    await user.click(submitButton());

    expect(emailField()).toHaveAccessibleDescription('Enter your email address.');
  });

  it('logs in with the trimmed email and goes to the events page', async () => {
    vi.mocked(authApi.login).mockResolvedValue(session);
    const { user } = renderApp({ route: '/login' });

    await user.type(emailField(), '  user@example.com ');
    await user.type(passwordField(), 'User@12345');
    await user.click(submitButton());

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'User@12345',
    });
    expect(loadSession()).toEqual(session);
  });

  it('returns to the page the visitor was trying to reach', async () => {
    vi.mocked(authApi.login).mockResolvedValue(session);
    const { user } = renderApp({ route: '/bookings' });

    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument();
  });

  it('says so when the credentials are wrong, and keeps the visitor on the page', async () => {
    vi.mocked(authApi.login).mockRejectedValue(
      new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'),
    );
    const { user } = renderApp({ route: '/login' });

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(submitButton()).toBeEnabled();
  });

  it('shows a friendly message when the server cannot be reached', async () => {
    vi.mocked(authApi.login).mockRejectedValue(
      new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection.'),
    );
    const { user } = renderApp({ route: '/login' });

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not reach the server. Check your connection.',
    );
  });

  it('clears the server error when the visitor tries again', async () => {
    vi.mocked(authApi.login).mockRejectedValueOnce(
      new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'),
    );
    vi.mocked(authApi.login).mockReturnValue(new Promise(() => {}));
    const { user } = renderApp({ route: '/login' });

    await fillAndSubmit(user);
    await screen.findByRole('alert');
    await user.click(submitButton());

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('disables the submit button while the request is pending', async () => {
    vi.mocked(authApi.login).mockReturnValue(new Promise(() => {}));
    const { user } = renderApp({ route: '/login' });

    await fillAndSubmit(user);

    expect(submitButton()).toBeDisabled();
    expect(authApi.login).toHaveBeenCalledTimes(1);
  });

  it('links to the register page', async () => {
    const { user } = renderApp({ route: '/login' });

    await user.click(screen.getByRole('link', { name: 'Create an account' }));

    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  });

  it('sends a visitor who is already logged in to the events page', () => {
    renderApp({ route: '/login', session });

    expect(screen.getByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
  });
});

describe('Login page: after someone else used this browser', () => {
  it('an admin logs out on /admin, a USER logs in, and lands on Events', async () => {
    vi.mocked(authApi.login).mockResolvedValue(session);
    const { user } = renderApp({
      route: '/admin',
      session: { user: adminUser, token: 'admin-token' },
    });

    await user.click(screen.getByRole('button', { name: 'Log out' }));
    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument();
  });
});

describe('Login page: focus after a failed submit', () => {
  it('moves the focus to the first invalid field', async () => {
    const { user } = renderApp({ route: '/login' });

    await user.type(emailField(), 'user@example.com');
    await user.click(submitButton());

    expect(passwordField()).toHaveFocus();
  });
});
