import { describe, expect, it, vi } from 'vitest';
import { saveSession, UNAUTHORIZED_EVENT } from '../auth/session';
import { demoUser } from '../test/fixtures';
import { ApiError, apiRequest } from './client';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Replaces `fetch` for one test. Returns the mock so the test can read what was sent. */
function stubFetch(result: Response | Error) {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    result instanceof Error ? Promise.reject(result) : Promise.resolve(result),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function sentRequest(fetchMock: ReturnType<typeof stubFetch>) {
  const [url, init] = fetchMock.mock.calls[0]!;
  return { url, init, headers: init.headers as Record<string, string> };
}

async function failureOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe('apiRequest', () => {
  it('calls the path under /api and returns the parsed JSON body', async () => {
    const fetchMock = stubFetch(jsonResponse(200, [{ id: 'e1' }]));

    const result = await apiRequest('/events');

    expect(result).toEqual([{ id: 'e1' }]);
    expect(sentRequest(fetchMock).url).toBe('/api/events');
    expect(sentRequest(fetchMock).init.method).toBe('GET');
  });

  it('attaches the stored token as a bearer header', async () => {
    saveSession({ user: demoUser, token: 'token-123' });
    const fetchMock = stubFetch(jsonResponse(200, []));

    await apiRequest('/events');

    expect(sentRequest(fetchMock).headers.Authorization).toBe('Bearer token-123');
  });

  it('sends no Authorization header when nobody is logged in', async () => {
    const fetchMock = stubFetch(jsonResponse(200, []));

    await apiRequest('/events');

    expect(sentRequest(fetchMock).headers).not.toHaveProperty('Authorization');
  });

  it('sends a body as JSON', async () => {
    const fetchMock = stubFetch(jsonResponse(201, { id: 'b1' }));

    await apiRequest('/events/e1/book', { method: 'POST', body: { tickets: 2 } });

    const { init, headers } = sentRequest(fetchMock);
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"tickets":2}');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('adds query values to the URL, leaving out empty ones', async () => {
    const fetchMock = stubFetch(jsonResponse(200, []));

    await apiRequest('/events/search', {
      query: { name: 'jazz & blues', venue: '', category: undefined, minPriceInPaise: 0 },
    });

    expect(sentRequest(fetchMock).url).toBe(
      '/api/events/search?name=jazz+%26+blues&minPriceInPaise=0',
    );
  });

  it('returns undefined for a 204 response', async () => {
    stubFetch(new Response(null, { status: 204 }));

    await expect(apiRequest('/events/e1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('turns the backend error shape into an ApiError', async () => {
    const details = [{ path: 'body.tickets', message: 'Too small' }];
    stubFetch(
      jsonResponse(400, {
        error: { code: 'VALIDATION_ERROR', message: 'Request validation failed', details },
      }),
    );

    const error = await failureOf(apiRequest('/events/e1/book', { method: 'POST', body: {} }));

    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details,
    });
  });

  it('reports a failed response that is not in the backend error shape as UNKNOWN_ERROR', async () => {
    stubFetch(new Response('<html>Bad gateway</html>', { status: 502 }));

    const error = await failureOf(apiRequest('/events'));

    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' });
    expect(error.message).toBe('Something went wrong. Please try again.');
  });

  it('reports a successful response whose body is not JSON as UNKNOWN_ERROR', async () => {
    // For example a proxy or a static host answering 200 with its own HTML page.
    stubFetch(new Response('<html>Welcome</html>', { status: 200 }));

    const error = await failureOf(apiRequest('/events'));

    expect(error).toMatchObject({ status: 200, code: 'UNKNOWN_ERROR' });
    expect(error.message).toBe('Something went wrong. Please try again.');
  });

  it('reports a network failure with a friendly message', async () => {
    stubFetch(new TypeError('Failed to fetch'));

    const error = await failureOf(apiRequest('/events'));

    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
    expect(error.message).toBe('Could not reach the server. Check your connection and try again.');
  });

  describe('session expiry signal', () => {
    function listenForUnauthorized() {
      const listener = vi.fn();
      window.addEventListener(UNAUTHORIZED_EVENT, listener);
      return listener;
    }

    it('announces a 401 UNAUTHORIZED so the app can log the user out', async () => {
      const listener = listenForUnauthorized();
      stubFetch(
        jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } }),
      );

      await failureOf(apiRequest('/events'));

      expect(listener).toHaveBeenCalledTimes(1);
      window.removeEventListener(UNAUTHORIZED_EVENT, listener);
    });

    it('does not announce a failed login (401 INVALID_CREDENTIALS)', async () => {
      const listener = listenForUnauthorized();
      stubFetch(
        jsonResponse(401, {
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
        }),
      );

      await failureOf(apiRequest('/auth/login', { method: 'POST', body: {} }));

      expect(listener).not.toHaveBeenCalled();
      window.removeEventListener(UNAUTHORIZED_EVENT, listener);
    });
  });
});
