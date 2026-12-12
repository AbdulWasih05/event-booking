import { act, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth';
import { adminUser, demoUser } from '../test/fixtures';
import { renderWithProviders } from '../test/render';
import { useAuth } from './AuthContext';
import {
  clearSession,
  loadSession,
  saveSession,
  SESSION_STORAGE_KEY,
  UNAUTHORIZED_EVENT,
} from './session';

vi.mock('../api/auth');

const session = { user: demoUser, token: 'user-token' };

/** Shows what the context holds and gives a button for each action. */
function AuthProbe() {
  const { user, login, register, logout } = useAuth();
  return (
    <div>
      <p>{user ? `Signed in as ${user.name}` : 'Signed out'}</p>
      <button onClick={() => void login({ email: 'user@example.com', password: 'User@12345' })}>
        login
      </button>
      <button
        onClick={() =>
          void register({ name: 'Demo User', email: 'user@example.com', password: 'User@12345' })
        }
      >
        register
      </button>
      <button onClick={logout}>logout</button>
    </div>
  );
}

describe('AuthProvider', () => {
  it('starts signed out when nothing is stored', () => {
    renderWithProviders(<AuthProbe />);

    expect(screen.getByText('Signed out')).toBeInTheDocument();
  });

  it('restores the session saved in localStorage on load', () => {
    renderWithProviders(<AuthProbe />, { session });

    expect(screen.getByText('Signed in as Demo User')).toBeInTheDocument();
  });

  it('ignores stored data that is not a session', () => {
    localStorage.setItem('stagepass.session', '{"token": 42');

    renderWithProviders(<AuthProbe />);

    expect(screen.getByText('Signed out')).toBeInTheDocument();
  });

  it('login signs the user in and saves the session', async () => {
    vi.mocked(authApi.login).mockResolvedValue(session);
    const { user } = renderWithProviders(<AuthProbe />);

    await user.click(screen.getByRole('button', { name: 'login' }));

    expect(await screen.findByText('Signed in as Demo User')).toBeInTheDocument();
    expect(authApi.login).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'User@12345',
    });
    expect(loadSession()).toEqual(session);
  });

  it('register signs the new user in and saves the session', async () => {
    vi.mocked(authApi.register).mockResolvedValue(session);
    const { user } = renderWithProviders(<AuthProbe />);

    await user.click(screen.getByRole('button', { name: 'register' }));

    expect(await screen.findByText('Signed in as Demo User')).toBeInTheDocument();
    expect(loadSession()).toEqual(session);
  });

  it('logout signs the user out and removes the saved session', async () => {
    const { user } = renderWithProviders(<AuthProbe />, { session });

    await user.click(screen.getByRole('button', { name: 'logout' }));

    expect(screen.getByText('Signed out')).toBeInTheDocument();
    expect(loadSession()).toBeNull();
  });

  it('logs the user out and says why when an API call reports 401 UNAUTHORIZED', () => {
    renderWithProviders(<AuthProbe />, { session });

    act(() => {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });

    expect(screen.getByText('Signed out')).toBeInTheDocument();
    expect(loadSession()).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your session has expired. Please log in again.',
    );
  });

  it('says so once when several requests fail with a 401 together', () => {
    renderWithProviders(<AuthProbe />, { session });

    act(() => {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });

    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('logs out when the stored session was removed elsewhere and a 401 arrives', () => {
    renderWithProviders(<AuthProbe />, { session });
    // Another tab logged out. No storage event here: this tab finds out from the failed request.
    clearSession();

    act(() => {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });

    expect(screen.getByText('Signed out')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your session has expired. Please log in again.',
    );
  });

  it('stays quiet about a 401 when nobody is signed in', () => {
    renderWithProviders(<AuthProbe />);

    act(() => {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('AuthProvider: another tab changes the session', () => {
  /** What the browser does in every other tab of the origin when one tab writes to localStorage. */
  function announceStorageChange() {
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: SESSION_STORAGE_KEY }));
    });
  }

  it('follows a session change made in another tab', () => {
    const { queryClient } = renderWithProviders(<AuthProbe />, { session });
    queryClient.setQueryData(['bookings'], ['a booking of Demo User']);

    saveSession({ user: adminUser, token: 'admin-token' });
    announceStorageChange();

    expect(screen.getByText('Signed in as Demo Admin')).toBeInTheDocument();
    expect(queryClient.getQueryData(['bookings'])).toBeUndefined();
  });

  it('signs out, without a message, when another tab logs out', () => {
    const { queryClient } = renderWithProviders(<AuthProbe />, { session });
    queryClient.setQueryData(['bookings'], ['a booking of Demo User']);

    clearSession();
    announceStorageChange();

    expect(screen.getByText('Signed out')).toBeInTheDocument();
    expect(queryClient.getQueryData(['bookings'])).toBeUndefined();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ignores a change to another key in localStorage', () => {
    const { queryClient } = renderWithProviders(<AuthProbe />, { session });
    queryClient.setQueryData(['bookings'], ['a booking of Demo User']);

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'another-app.setting' }));
    });

    expect(screen.getByText('Signed in as Demo User')).toBeInTheDocument();
    expect(queryClient.getQueryData(['bookings'])).toEqual(['a booking of Demo User']);
  });
});
