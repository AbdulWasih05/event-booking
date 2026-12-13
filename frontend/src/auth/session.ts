import type { User } from '../api/types';

/** What a logged-in browser remembers: who the user is and the JWT that proves it. */
export interface Session {
  user: User;
  token: string;
}

/**
 * Fired on `window` by the API client when the server answers 401 UNAUTHORIZED.
 * AuthProvider listens and logs the user out. An event keeps the client free of React.
 */
export const UNAUTHORIZED_EVENT = 'auth:unauthorized';

// PRD decision D7: the JWT lives in localStorage. Simple, at the cost of XSS exposure.
export const SESSION_STORAGE_KEY = 'stagepass.session';

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false;
  const { user, token } = value as Partial<Session>;
  return typeof token === 'string' && typeof user === 'object' && user !== null;
}

/** The saved session, or null if there is none or the stored value is not one. */
export function loadSession(): Session | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? 'null');
    return isSession(stored) ? stored : null;
  } catch {
    // Not JSON (edited by hand or left by another app on this origin): treat it as signed out.
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_STORAGE_KEY);
}
