import type { Response } from 'supertest';

/** The response is an error in the PRD shape with this status and code. */
export function expectError(response: Response, status: number, code: string): void {
  expect({ status: response.status, code: response.body?.error?.code }).toEqual({ status, code });
  expect(response.body.error.message).toEqual(expect.any(String));
}

/** The response is a 400 VALIDATION_ERROR that names `path` (for example `body.name`) in its details. */
export function expectValidationError(response: Response, path: string): void {
  expectError(response, 400, 'VALIDATION_ERROR');
  const paths = response.body.error.details.map((detail: { path: string }) => detail.path);
  expect(paths).toContain(path);
}

/** A 404 for a missing event, as opposed to the catch-all 404 for a route that does not exist. */
export function expectEventNotFound(response: Response): void {
  expect(response.status).toBe(404);
  expect(response.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Event not found' } });
}
