import express, { type Express } from 'express';
import request from 'supertest';
import {
  AppError,
  ConflictError,
  errorHandler,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../src/errors';

/** A throwaway app whose only route throws the given error into the real error middleware. */
function appThatThrows(error: unknown): Express {
  const app = express();
  app.get('/boom', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler with AppError subclasses', () => {
  it('maps ValidationError to 400 VALIDATION_ERROR with details', async () => {
    const details = [{ path: 'body.tickets', message: 'Must be at least 1' }];

    const response = await request(appThatThrows(new ValidationError('Invalid request', details)))
      .get('/boom')
      .expect(400);

    expect(response.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details },
    });
  });

  it('leaves details out of the body when none are given', async () => {
    const response = await request(appThatThrows(new ValidationError('Invalid request')))
      .get('/boom')
      .expect(400);

    expect(response.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid request' },
    });
  });

  it('maps UnauthorizedError to 401 UNAUTHORIZED', async () => {
    const response = await request(appThatThrows(new UnauthorizedError('Token missing')))
      .get('/boom')
      .expect(401);

    expect(response.body).toEqual({ error: { code: 'UNAUTHORIZED', message: 'Token missing' } });
  });

  it('lets UnauthorizedError carry another code such as INVALID_CREDENTIALS', async () => {
    const error = new UnauthorizedError('Email or password is incorrect', 'INVALID_CREDENTIALS');

    const response = await request(appThatThrows(error)).get('/boom').expect(401);

    expect(response.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect' },
    });
  });

  it('maps ForbiddenError to 403 FORBIDDEN', async () => {
    const response = await request(appThatThrows(new ForbiddenError('Admins only')))
      .get('/boom')
      .expect(403);

    expect(response.body).toEqual({ error: { code: 'FORBIDDEN', message: 'Admins only' } });
  });

  it('maps NotFoundError to 404 NOT_FOUND', async () => {
    const response = await request(appThatThrows(new NotFoundError('Event not found')))
      .get('/boom')
      .expect(404);

    expect(response.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
  });

  it('maps ConflictError to 409 with the code the caller supplies', async () => {
    const error = new ConflictError('INSUFFICIENT_SEATS', 'Only 2 seats left');

    const response = await request(appThatThrows(error)).get('/boom').expect(409);

    expect(response.body).toEqual({
      error: { code: 'INSUFFICIENT_SEATS', message: 'Only 2 seats left' },
    });
  });

  it('makes every subclass an AppError', () => {
    expect(new ConflictError('EVENT_CODE_TAKEN', 'Taken')).toBeInstanceOf(AppError);
    expect(new NotFoundError('Missing')).toBeInstanceOf(AppError);
  });

  it('maps an error rejected by an async handler', async () => {
    const app = express();
    app.get('/boom', async () => {
      throw new NotFoundError('Booking not found');
    });
    app.use(errorHandler);

    const response = await request(app).get('/boom').expect(404);

    expect(response.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Booking not found' } });
  });
});

describe('errorHandler with unexpected errors', () => {
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it('responds 500 INTERNAL_ERROR without leaking the message or stack', async () => {
    const error = new Error('SQLITE_CANTOPEN: /srv/secret/prod.db');

    const response = await request(appThatThrows(error)).get('/boom').expect(500);

    expect(response.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
    expect(response.text).not.toContain('SQLITE_CANTOPEN');
    expect(response.text).not.toContain('errorHandler.test.ts');
  });

  it('logs the unexpected error on the server', async () => {
    const error = new Error('SQLITE_CANTOPEN: /srv/secret/prod.db');

    await request(appThatThrows(error)).get('/boom').expect(500);

    expect(consoleError).toHaveBeenCalledWith(error);
  });

  it('treats a thrown non-Error value as an internal error', async () => {
    const response = await request(appThatThrows('just a string')).get('/boom').expect(500);

    expect(response.body.error.code).toBe('INTERNAL_ERROR');
  });
});
