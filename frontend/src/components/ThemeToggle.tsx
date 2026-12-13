import { Moon, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ICON } from './icons';

type Theme = 'light' | 'dark';

/** Also read by the inline script in index.html, which applies the saved theme before first paint. */
export const THEME_STORAGE_KEY = 'stagepass-theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function systemTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

function savedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Both icons are always rendered, stacked; the one that is not showing is turned away and faded out.
const ICON_BASE =
  'absolute inset-0 m-auto transition-[opacity,rotate,scale] duration-[300ms,400ms,400ms] ease-spring';
const ICON_OFF = 'opacity-0 -rotate-90 scale-60';

/**
 * Light ⇄ dark. With nothing saved the page follows the OS (and keeps following it live); the first
 * click saves the opposite of what is on screen. The switch is a circular reveal from the button
 * (View Transitions API), a short colour crossfade where that API is missing, and instant under
 * prefers-reduced-motion.
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => savedTheme() ?? systemTheme());
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    // Only while the visitor has not chosen: a saved choice outranks the OS.
    const followSystem = () => {
      if (!savedTheme()) setTheme(systemTheme());
    };
    query.addEventListener('change', followSystem);
    return () => query.removeEventListener('change', followSystem);
  }, []);

  function commit(next: Theme) {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage is blocked: the choice lasts for this page.
    }
    setTheme(next);
  }

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    const root = document.documentElement;
    if (prefersReducedMotion()) return commit(next);

    if (!document.startViewTransition) {
      root.classList.add('theme-fade');
      commit(next);
      window.setTimeout(() => root.classList.remove('theme-fade'), 300);
      return;
    }

    // The circle grows from the button's centre to the farthest corner of the window.
    const rect = buttonRef.current?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 40;
    const y = rect ? rect.top + rect.height / 2 : 32;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const transition = document.startViewTransition(() => commit(next));
    void transition.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 450,
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    });
  }

  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="relative inline-grid size-8 shrink-0 cursor-pointer place-items-center rounded-control text-muted transition-colors duration-150 hover:bg-sheet hover:text-ink touch:size-10"
    >
      <Sun {...ICON} className={`${ICON_BASE} ${theme === 'dark' ? '' : ICON_OFF}`} />
      <Moon {...ICON} className={`${ICON_BASE} ${theme === 'light' ? '' : ICON_OFF}`} />
    </button>
  );
}
