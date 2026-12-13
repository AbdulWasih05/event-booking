import { ApiError } from './client';

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

// Our own wording per code, so the UI never depends on (or leaks) the server's message text.
const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email or password is incorrect.',
  EMAIL_TAKEN: 'An account with this email already exists. Try logging in instead.',
  INSUFFICIENT_SEATS: 'Not enough seats are left for that many tickets.',
  EVENT_ALREADY_STARTED: 'This event has already started.',
  BOOKING_ALREADY_CANCELLED: 'This booking has already been cancelled.',
  EVENT_HAS_BOOKINGS: 'This event has confirmed bookings, so it cannot be deleted.',
  EVENT_CODE_TAKEN: 'Another event already uses this event code.',
  FORBIDDEN: 'You do not have permission to do that.',
  UNAUTHORIZED: 'Your session has expired. Please log in again.',
  NOT_FOUND: 'We could not find that. It may have been removed.',
};

interface ValidationDetail {
  /** Where the problem is, for example `body.tickets` or `query.from`. */
  path: string;
  message: string;
}

function isValidationDetail(value: unknown): value is ValidationDetail {
  if (typeof value !== 'object' || value === null) return false;
  const { path, message } = value as Partial<ValidationDetail>;
  return typeof path === 'string' && typeof message === 'string';
}

/**
 * The failing fields of a VALIDATION_ERROR as `{ field: message }`, for showing next to form inputs.
 * `body.email` becomes `email`. The first message per field wins. Empty for any other error.
 */
export function toFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR') return {};
  if (!Array.isArray(error.details)) return {};

  const fieldErrors: Record<string, string> = {};
  for (const detail of error.details) {
    if (!isValidationDetail(detail)) continue;
    const field = detail.path.split('.').slice(1).join('.') || detail.path;
    fieldErrors[field] ??= detail.message;
  }
  return fieldErrors;
}

function validationMessage(error: ApiError): string {
  const fields = Object.entries(toFieldErrors(error)).map(
    ([field, message]) => `${field}: ${message}`,
  );
  return fields.length > 0
    ? `Please check the details you entered. ${fields.join('; ')}`
    : 'Please check the details you entered and try again.';
}

/** Text to show a user for any failure of an API call. */
export function toUserMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return FALLBACK_MESSAGE;
  if (error.code === 'VALIDATION_ERROR') return validationMessage(error);
  // Written by the client itself, so it is already user-facing.
  if (error.code === 'NETWORK_ERROR') return error.message;
  return MESSAGES[error.code] ?? FALLBACK_MESSAGE;
}
