// Limits the backend enforces that more than one form checks before asking it.

/** The most seats an event can have, whether set on create or reached by adding seats. */
export const MAX_SEATS = 1_000_000;
export const MAX_SEATS_MESSAGE = `An event can hold at most ${MAX_SEATS.toLocaleString('en-IN')} seats.`;
