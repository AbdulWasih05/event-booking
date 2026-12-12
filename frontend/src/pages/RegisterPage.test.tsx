import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { listMyBookings } from '../api/bookings';
import { ApiError } from '../api/client';
import { listEvents } from '../api/events';
import { loadSession } from '../auth/session';
import { demoUser } from '../test/fixtures';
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

function nameField() {
  return screen.getByLabelText('Name');
}

function emailField() {
  return screen.getByLabelText('Email');
}

function passwordField() {
  return screen.getByLabelText('Password');
}

function submitButton() {
  return screen.getByRole('button', { name: 'Create account' });
}

async function fillAndSubmit(user: ReturnType<typeof renderApp>['user']) {
  await user.type(nameField(), 'Demo User');
  await user.type(emailField(), 'user@example.com');
  await user.type(passwordField(), 'User@12345');
  await user.click(submitButton());
}

describe('Register page', () => {
  it('shows an inline error for each invalid field and does not call the server', async () => {
    const { user } = renderApp({ route: '/register' });

    await user.type(nameField(), '   ');
    await user.type(emailField(), 'user@');
    await user.type(passwordField(), 'short');
    await user.click(submitButton());

    expect(nameField()).toBeInvalid();
    expect(nameField()).toHaveAccessibleDescription('Enter your name.');
    expect(emailField()).toBeInvalid();
    expect(emailField()).toHaveAccessibleDescription('Enter a valid email address.');
    expect(passwordField()).toBeInvalid();
    expect(passwordField()).toHaveAccessibleDescription('Use at least 8 characters.');
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('accepts a password of exactly 8 characters', async () => {
    vi.mocked(authApi.register).mockResolvedValue(session);
    const { user } = renderApp({ route: '/register' });

    await user.type(nameField(), 'Demo User');
    await user.type(emailField(), 'user@example.com');
    await user.type(passwordField(), '12345678');
    await user.click(submitButton());

    expect(authApi.register).toHaveBeenCalledTimes(1);
  });

  it('rejects a password longer than the 72 bytes the server accepts', async () => {
    const { user } = renderApp({ route: '/register' });

    await user.type(nameField(), 'Demo User');
    await user.type(emailField(), 'user@example.com');
    // Pasted, not typed: 73 keystrokes would only make the test slow.
    await user.click(passwordField());
    await user.paste('a'.repeat(73));
    await user.click(submitButton());

    expect(passwordField()).toHaveAccessibleDescription(
      'That password is too long. Use a shorter one.',
    );
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('explains the password rule before anything is typed', () => {
    renderApp({ route: '/register' });

    expect(passwordField()).toBeValid();
    expect(passwordField()).toHaveAccessibleDescription('At least 8 characters.');
  });

  it('registers with trimmed values, signs the user in and goes to the events page', async () => {
    vi.mocked(authApi.register).mockResolvedValue(session);
    const { user } = renderApp({ route: '/register' });

    await user.type(nameField(), '  Demo User ');
    await user.type(emailField(), ' user@example.com ');
    await user.type(passwordField(), ' User@12345 ');
    await user.click(submitButton());

    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
    expect(authApi.register).toHaveBeenCalledWith({
      name: 'Demo User',
      email: 'user@example.com',
      // Spaces are part of a password: the server does not trim it, so neither does the form.
      password: ' User@12345 ',
    });
    expect(loadSession()).toEqual(session);
  });

  it('shows on the email field that the email is already registered', async () => {
    vi.mocked(authApi.register).mockRejectedValue(
      new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists'),
    );
    const { user } = renderApp({ route: '/register' });

    await fillAndSubmit(user);

    expect(await screen.findByText(/An account with this email already exists/)).toBeVisible();
    expect(emailField()).toBeInvalid();
    expect(emailField()).toHaveAccessibleDescription(
      'An account with this email already exists. Try logging in instead.',
    );
    expect(submitButton()).toBeEnabled();
  });

  it('maps server validation details to their fields', async () => {
    vi.mocked(authApi.register).mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed', [
        { path: 'body.password', message: 'Password must be at most 72 bytes' },
        { path: 'body.name', message: 'Too big: expected string to have <=100 characters' },
      ]),
    );
    const { user } = renderApp({ route: '/register' });

    await fillAndSubmit(user);

    expect(await screen.findByText('Password must be at most 72 bytes')).toBeVisible();
    expect(passwordField()).toHaveAccessibleDescription('Password must be at most 72 bytes');
    expect(nameField()).toHaveAccessibleDescription(
      'Too big: expected string to have <=100 characters',
    );
  });

  it('shows a general alert for a server error that belongs to no field', async () => {
    vi.mocked(authApi.register).mockRejectedValue(
      new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong'),
    );
    const { user } = renderApp({ route: '/register' });

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.',
    );
  });

  it('disables the submit button while the request is pending', async () => {
    vi.mocked(authApi.register).mockReturnValue(new Promise(() => {}));
    const { user } = renderApp({ route: '/register' });

    await fillAndSubmit(user);

    expect(submitButton()).toBeDisabled();
  });

  it('links to the login page', async () => {
    const { user } = renderApp({ route: '/register' });

    await user.click(screen.getByRole('link', { name: 'Log in' }));

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('sends a visitor who is already logged in to the events page', () => {
    renderApp({ route: '/register', session });

    expect(screen.getByRole('heading', { name: 'Upcoming events' })).toBeInTheDocument();
  });
});

describe('Register page: focus after a failed submit', () => {
  it('moves the focus to the first invalid field', async () => {
    const { user } = renderApp({ route: '/register' });

    await user.type(nameField(), 'Demo User');
    await user.type(passwordField(), 'short');
    await user.click(submitButton());

    expect(emailField()).toHaveFocus();
  });

  it('moves the focus to the field the server refused', async () => {
    vi.mocked(authApi.register).mockRejectedValue(
      new ApiError(409, 'EMAIL_TAKEN', 'server wording'),
    );
    const { user } = renderApp({ route: '/register' });

    await fillAndSubmit(user);

    await screen.findByText(/An account with this email already exists/);
    expect(emailField()).toHaveFocus();
  });
});
