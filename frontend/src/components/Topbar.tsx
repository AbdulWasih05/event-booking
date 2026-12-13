import { CalendarDays, LogOut, Settings2, Ticket } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Button } from './Button';
import { ICON } from './icons';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

/** The page each path shows, as it is named beside the brand. */
const CRUMBS: Record<string, string> = {
  '/': 'Events',
  '/bookings': 'My Bookings',
  '/admin': 'Admin',
  '/login': 'Log in',
  '/register': 'Register',
};

// Below `nav` (720px) a label is hidden from the eye only, so its link keeps its accessible name.
const LABEL = 'max-nav:sr-only';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  const state = isActive ? 'bg-sheet text-ink' : 'text-muted hover:bg-sheet hover:text-ink';
  return `inline-flex h-8 items-center justify-center gap-1.5 rounded-control px-2.5 text-sm font-medium transition-colors duration-150 touch:h-10 max-nav:w-9 max-nav:px-0 ${state}`;
}

/**
 * The bar across the top of every page: brand and current page on the left; on the right the
 * navigation, the theme toggle and the account. It stays in view, with the page blurred beneath it.
 */
export function Topbar() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-rule bg-paper/80 backdrop-blur-[10px] backdrop-saturate-[1.4]">
      <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between gap-3 px-4 nav:gap-4 nav:px-6">
        <div className="flex min-w-0 items-center gap-2.5 text-[15px] leading-none">
          <Link
            to="/"
            aria-label="Stagepass, home"
            className="inline-flex items-center gap-2.5 rounded-control font-semibold tracking-[-0.01em] text-ink"
          >
            <Logo size={22} />
            Stagepass
          </Link>
          <span aria-hidden="true" className="text-xl font-light text-rule-strong max-nav:hidden">
            /
          </span>
          <span data-testid="crumb" className="truncate font-medium text-muted max-nav:hidden">
            {CRUMBS[pathname] ?? 'Not found'}
          </span>
        </div>

        <div className="flex min-w-0 items-center gap-1">
          {user && (
            <nav aria-label="Main" className="flex items-center gap-1 max-nav:gap-0">
              <NavLink to="/" end className={navLinkClass}>
                <CalendarDays {...ICON} />
                <span className={LABEL}>Events</span>
              </NavLink>
              <NavLink to="/bookings" className={navLinkClass}>
                <Ticket {...ICON} />
                <span className={LABEL}>My Bookings</span>
              </NavLink>
              {user.role === 'ADMIN' && (
                <NavLink to="/admin" className={navLinkClass}>
                  <Settings2 {...ICON} />
                  <span className={LABEL}>Admin</span>
                </NavLink>
              )}
            </nav>
          )}
          {user && (
            <span
              aria-hidden="true"
              className="mx-1.5 h-5 w-px shrink-0 bg-rule-strong max-nav:hidden"
            />
          )}
          <ThemeToggle />
          {user && (
            <>
              <span
                className="ml-2 max-w-40 truncate text-sm text-muted max-lg:hidden"
                title={user.email}
              >
                {user.name}
              </span>
              <Button
                variant="secondary"
                size="sm"
                className="ml-2 max-nav:ml-1 max-nav:w-10 max-nav:px-0"
                title="Log out"
                onClick={logout}
              >
                <LogOut {...ICON} />
                <span className={LABEL}>Log out</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
