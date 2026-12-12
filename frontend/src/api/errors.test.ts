import { describe, expect, it } from 'vitest';
import { ApiError } from './client';
import { toFieldErrors, toUserMessage } from './errors';

function apiError(code: string, status = 409, details?: unknown): ApiError {
  return new ApiError(status, code, `server text for ${code}`, details);
}

describe('toUserMessage', () => {
  it.each([
    ['INVALID_CREDENTIALS', 'Email or password is incorrect.'],
    ['EMAIL_TAKEN', 'An account with this email already exists. Try logging in instead.'],
    ['INSUFFICIENT_SEATS', 'Not enough seats are left for that many tickets.'],
    ['EVENT_ALREADY_STARTED', 'This event has already started.'],
    ['BOOKING_ALREADY_CANCELLED', 'This booking has already been cancelled.'],
    ['EVENT_HAS_BOOKINGS', 'This event has confirmed bookings, so it cannot be deleted.'],
    ['EVENT_CODE_TAKEN', 'Another event already uses this event code.'],
    ['FORBIDDEN', 'You do not have permission to do that.'],
    ['UNAUTHORIZED', 'Your session has expired. Please log in again.'],
    ['NOT_FOUND', 'We could not find that. It may have been removed.'],
  ])('explains %s in plain words', (code, text) => {
    expect(toUserMessage(apiError(code))).toBe(text);
  });

  it('lists the failing fields of a VALIDATION_ERROR', () => {
    const error = apiError('VALIDATION_ERROR', 400, [
      { path: 'body.tickets', message: 'Too small: expected number to be >=1' },
      { path: 'body.name', message: 'Required' },
    ]);

    expect(toUserMessage(error)).toBe(
      'Please check the details you entered. tickets: Too small: expected number to be >=1; name: Required',
    );
  });

  it('gives a general hint for a VALIDATION_ERROR without details', () => {
    expect(toUserMessage(apiError('VALIDATION_ERROR', 400))).toBe(
      'Please check the details you entered and try again.',
    );
  });

  it('keeps the friendly text of a network failure', () => {
    const error = new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.');

    expect(toUserMessage(error)).toBe('Could not reach the server.');
  });

  it('falls back to a general message for an unknown code, never the raw server text', () => {
    expect(toUserMessage(apiError('INTERNAL_ERROR', 500))).toBe(
      'Something went wrong. Please try again.',
    );
  });

  it('falls back to a general message for anything that is not an ApiError', () => {
    expect(toUserMessage(new TypeError('boom'))).toBe('Something went wrong. Please try again.');
  });
});

describe('toFieldErrors', () => {
  it('maps validation details to field names, dropping the request part', () => {
    const error = apiError('VALIDATION_ERROR', 400, [
      { path: 'body.email', message: 'Invalid email address' },
      { path: 'body.password', message: 'Password must be at most 72 bytes' },
    ]);

    expect(toFieldErrors(error)).toEqual({
      email: 'Invalid email address',
      password: 'Password must be at most 72 bytes',
    });
  });

  it('keeps the first message when a field fails more than once', () => {
    const error = apiError('VALIDATION_ERROR', 400, [
      { path: 'body.name', message: 'first' },
      { path: 'body.name', message: 'second' },
    ]);

    expect(toFieldErrors(error)).toEqual({ name: 'first' });
  });

  it('returns nothing for other errors or malformed details', () => {
    expect(toFieldErrors(apiError('EMAIL_TAKEN'))).toEqual({});
    expect(toFieldErrors(apiError('VALIDATION_ERROR', 400, 'not a list'))).toEqual({});
    expect(toFieldErrors(new Error('boom'))).toEqual({});
  });
});
