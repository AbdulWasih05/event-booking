import { loadSession, UNAUTHORIZED_EVENT } from '../auth/session';

/** Every failed API call, whatever the cause: the backend's error, a bad response or no network. */
export class ApiError extends Error {
  constructor(
    /** HTTP status, or 0 when no response arrived. */
    readonly status: number,
    /** The backend's error code (PRD section 5), or NETWORK_ERROR / UNKNOWN_ERROR from this client. */
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type QueryValue = string | number | undefined;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** Sent as JSON. */
  body?: unknown;
  /** Added to the URL. Undefined and empty values are left out. */
  query?: Record<string, QueryValue>;
}

// `||`, not `??`: an empty VITE_API_URL in an env file means "not set".
const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

function buildUrl(path: string, query: Record<string, QueryValue> = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const queryString = params.toString();
  return `${API_BASE_URL}${path}${queryString ? `?${queryString}` : ''}`;
}

function buildHeaders(hasBody: boolean): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (hasBody) headers['Content-Type'] = 'application/json';

  const token = loadSession()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function unknownError(response: Response): ApiError {
  return new ApiError(response.status, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.');
}

/** Reads `{ error: { code, message, details? } }`. Anything else (a proxy's HTML page) is UNKNOWN_ERROR. */
async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as { error?: Partial<ApiError> };
    const { code, message, details } = body.error ?? {};
    if (typeof code === 'string' && typeof message === 'string') {
      return new ApiError(response.status, code, message, details);
    }
  } catch {
    // Not JSON: fall through to the general error.
  }
  return unknownError(response);
}

/**
 * Calls the API and returns the parsed JSON body (undefined for 204).
 * Attaches the saved token. Always rejects with an ApiError, never a raw fetch error.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query } = options;
  const hasBody = body !== undefined;

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers: buildHeaders(hasBody),
      body: hasBody ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Could not reach the server. Check your connection and try again.',
    );
  }

  if (!response.ok) {
    const error = await toApiError(response);
    // The token is missing, invalid or expired. A wrong password is INVALID_CREDENTIALS, not this.
    if (error.code === 'UNAUTHORIZED') window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw error;
  }

  if (response.status === 204) return undefined as T;
  try {
    return (await response.json()) as T;
  } catch {
    // A 2xx that is not JSON did not come from the backend (a proxy's or a static host's page).
    throw unknownError(response);
  }
}
