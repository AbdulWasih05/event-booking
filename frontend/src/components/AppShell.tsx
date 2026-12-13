import { Outlet } from 'react-router-dom';
import { Topbar } from './Topbar';

/** The frame around every page: the top bar, then the page itself in the same 1240px column. */
export function AppShell() {
  return (
    // Clipped sideways: the Events hero is as wide as the window, scrollbar included.
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <a
        href="#main"
        className="sr-only rounded-control border border-rule-strong bg-paper px-3 py-2 text-sm font-medium focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>

      <Topbar />

      <main
        id="main"
        className="mx-auto w-full max-w-[1240px] flex-1 px-4 pt-10 pb-18 nav:px-6 sm:pt-12"
      >
        <Outlet />
      </main>
    </div>
  );
}
