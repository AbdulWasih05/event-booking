import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { AuthProvider } from '../auth/AuthContext';
import { saveSession, type Session } from '../auth/session';
import { ToastProvider } from '../components/Toast';

interface RenderOptions {
  /** The path the browser is on when the app loads. */
  route?: string;
  /** A session already in localStorage, as if the user had logged in earlier. */
  session?: Session;
}

/** Renders `ui` inside the same providers as `main.tsx`, with an in-memory router. */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/', session }: RenderOptions = {},
) {
  if (session) saveSession(session);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  return {
    // No pause between keystrokes: user-event otherwise waits a timer tick after every key.
    user: userEvent.setup({ delay: null }),
    /** For a test that needs to seed or read the query cache. */
    queryClient,
    ...render(
      <MemoryRouter initialEntries={[route]}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>{ui}</AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </MemoryRouter>,
    ),
  };
}

/** Renders the whole app (routes and shell) at `route`. */
export function renderApp(options: RenderOptions = {}) {
  return renderWithProviders(<App />, options);
}
