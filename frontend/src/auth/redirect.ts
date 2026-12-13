import type { Location } from 'react-router-dom';

/** Router state carried to the login page, so it can send the user back afterwards. */
interface LoginRedirectState {
  from: string;
}

const HOME = '/';

/** State for the redirect to `/login`: remembers the page the visitor asked for. */
export function rememberLocation(location: Location): LoginRedirectState {
  return { from: `${location.pathname}${location.search}` };
}

// One leading slash: a path inside this app. "//host" and "/\host" are read by browsers as another
// site, and router state is not ours alone to write, so anything else is not followed.
const APP_PATH = /^\/(?![/\\])/;

/** Where to go after logging in: the remembered page, or the events page. */
export function intendedPath(state: unknown): string {
  const from = (state as Partial<LoginRedirectState> | null)?.from;
  return typeof from === 'string' && APP_PATH.test(from) ? from : HOME;
}
