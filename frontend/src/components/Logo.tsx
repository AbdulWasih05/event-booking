import { useId } from 'react';

// The Stagepass mark: a ticket stub (the notches are where it tears) carrying a check, a pass that
// has been confirmed. The check is knocked out of the ticket with a mask, so the gap around it is
// transparent on any background. Drawn on a 24px grid, to read in the top bar and at 16px.
const TICKET =
  'M4.5 4.5H19.5A2.5 2.5 0 0 1 22 7V9.75A2.25 2.25 0 0 0 22 14.25V17A2.5 2.5 0 0 1 19.5 19.5H4.5A2.5 2.5 0 0 1 2 17V14.25A2.25 2.25 0 0 0 2 9.75V7A2.5 2.5 0 0 1 4.5 4.5Z';
const CHECK = 'M8.5 12.2l2.5 2.5 4.6-4.9';

export function Logo({ size = 22, title = 'Stagepass' }: { size?: number; title?: string }) {
  // Several copies on one page must not share a mask id.
  const maskId = `stagepass-logo-cut-${useId().replace(/:/g, '')}`;

  return (
    <svg
      role="img"
      aria-label={title}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <title>{title}</title>
      <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
        <rect width="24" height="24" fill="#fff" />
        <path
          d={CHECK}
          fill="none"
          stroke="#000"
          strokeWidth={4.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </mask>
      <path d={TICKET} fill="currentColor" mask={`url(#${maskId})`} />
      <path
        d={CHECK}
        fill="none"
        stroke="var(--color-accent, currentColor)"
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
