/** The ring inside a button that is waiting. Decoration only: the button itself is marked busy. */
export function Spinner() {
  return (
    // The wrapper fades the ring in, so the button's swap to "waiting" is not a jump. One element
    // cannot run both animations.
    <span aria-hidden="true" className="inline-flex shrink-0 animate-fade-in">
      <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
    </span>
  );
}
