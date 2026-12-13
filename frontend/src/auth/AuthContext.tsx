import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as authApi from '../api/auth';
import type { User } from '../api/types';
import { useToast } from '../components/Toast';
import {
  clearSession,
  loadSession,
  saveSession,
  SESSION_STORAGE_KEY,
  UNAUTHORIZED_EVENT,
  type Session,
} from './session';

interface AuthContextValue {
  /** The logged-in user, or null. */
  user: User | null;
  /** Both reject with the ApiError from the server, for the form to show. */
  login: (input: authApi.LoginInput) => Promise<void>;
  register: (input: authApi.RegisterInput) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Owns the session: restores it from localStorage on load and keeps the two in step, including
 * when another tab of the app logs in or out. Must sit inside QueryClientProvider and ToastProvider.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  // Whether this tab shows someone as signed in. A ref next to the state, so that event handlers
  // read the current answer even when several fire before React renders again.
  const isSignedIn = useRef(session !== null);
  const queryClient = useQueryClient();
  const toast = useToast();

  const showSession = useCallback((newSession: Session | null) => {
    isSignedIn.current = newSession !== null;
    setSession(newSession);
  }, []);

  const signIn = useCallback(
    (newSession: Session) => {
      saveSession(newSession);
      showSession(newSession);
    },
    [showSession],
  );

  const login = useCallback(
    async (input: authApi.LoginInput) => signIn(await authApi.login(input)),
    [signIn],
  );

  const register = useCallback(
    async (input: authApi.RegisterInput) => signIn(await authApi.register(input)),
    [signIn],
  );

  const logout = useCallback(() => {
    clearSession();
    // Cached bookings and events belong to the user who is leaving.
    queryClient.clear();
    showSession(null);
  }, [queryClient, showSession]);

  useEffect(() => {
    function handleUnauthorized() {
      // Several requests can fail at once with the same expired token: act on the first only.
      // Asked of this tab, not of localStorage: another tab may already have removed the session.
      if (!isSignedIn.current) return;
      logout();
      toast.error('Your session has expired. Please log in again.');
    }

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, [logout, toast]);

  // Every request reads its token from localStorage, which all tabs share. So when another tab logs
  // in or out, this tab must show that session too, or it would name one user and act as another.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      // A null key means the whole storage was cleared.
      if (event.key !== null && event.key !== SESSION_STORAGE_KEY) return;

      const stored = loadSession();
      showSession(stored);
      // What is cached was fetched for the previous session. With someone signed in, the pages on
      // screen load again as them; with nobody, the cache is dropped and the guards go to login.
      if (stored) void queryClient.resetQueries();
      else queryClient.clear();
    }

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [queryClient, showSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      login,
      register,
      logout,
    }),
    [session, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside an AuthProvider');
  return value;
}
