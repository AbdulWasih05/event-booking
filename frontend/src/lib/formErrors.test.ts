import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import { fromServerError, hasErrors, onlyErrors, toFormFields } from './formErrors';

const FORM_FIELDS = { name: 'name', ticketPriceInPaise: 'price' } as const;

function validationError(...paths: string[]) {
  return new ApiError(
    400,
    'VALIDATION_ERROR',
    'Request validation failed',
    paths.map((path) => ({ path, message: `${path} is wrong` })),
  );
}

describe('onlyErrors', () => {
  it('keeps the fields that have a message and drops the rest', () => {
    const errors = onlyErrors({ email: 'Enter your email address.', password: undefined });

    expect(errors).toEqual({ email: 'Enter your email address.' });
    expect(hasErrors(errors)).toBe(true);
  });

  it('gives an empty object, meaning valid, when nothing is wrong', () => {
    const errors = onlyErrors({ email: undefined });

    expect(errors).toEqual({});
    expect(hasErrors(errors)).toBe(false);
  });
});

describe('toFormFields', () => {
  it('renames the server’s fields to the form’s and leaves out the ones the form does not have', () => {
    const errors = toFormFields(
      { ticketPriceInPaise: 'Too high', name: 'Too long', role: 'Unrecognised' },
      FORM_FIELDS,
    );

    expect(errors).toEqual({ price: 'Too high', name: 'Too long' });
  });
});

describe('fromServerError', () => {
  it('puts a validation error on the fields the server names', () => {
    const failure = fromServerError(validationError('body.ticketPriceInPaise'), FORM_FIELDS);

    expect(failure).toEqual({ fieldErrors: { price: 'body.ticketPriceInPaise is wrong' } });
  });

  it('puts a conflict on the field its error code is about, in our own words', () => {
    const failure = fromServerError(
      new ApiError(409, 'EVENT_CODE_TAKEN', 'server wording'),
      { eventCode: 'eventCode' },
      { EVENT_CODE_TAKEN: 'eventCode' },
    );

    expect(failure).toEqual({
      fieldErrors: { eventCode: 'Another event already uses this event code.' },
    });
  });

  it('gives one message for the whole form when no field of the form is to blame', () => {
    expect(fromServerError(validationError('body.role'), FORM_FIELDS)).toEqual({
      fieldErrors: {},
      formError: 'Please check the details you entered. role: body.role is wrong',
    });
    expect(
      fromServerError(new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.'), FORM_FIELDS),
    ).toEqual({ fieldErrors: {}, formError: 'Could not reach the server.' });
    expect(fromServerError(new Error('boom'), FORM_FIELDS)).toEqual({
      fieldErrors: {},
      formError: 'Something went wrong. Please try again.',
    });
  });
});
