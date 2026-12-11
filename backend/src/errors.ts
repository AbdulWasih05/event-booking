import type { ErrorRequestHandler } from 'express';

/** Base for every error the API reports on purpose. The error middleware turns it into the PRD error shape. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export interface ValidationDetail {
  /** Where the problem is, for example `body.tickets` or `query.from`. */
  path: string;
  message: string;
}

/** The one 400 every validation failure becomes, from the zod schemas and from the services alike. */
export function invalidFields(details: ValidationDetail[]): ValidationError {
  return new ValidationError('Request validation failed', details);
}

/** For a single field, as in the rules the schemas cannot check alone (they need the clock or the stored row). */
export function invalidField(path: string, message: string): ValidationError {
  return invalidFields([{ path, message }]);
}

export class UnauthorizedError extends AppError {
  /** `code` is overridable because login failures report INVALID_CREDENTIALS. */
  constructor(message: string, code = 'UNAUTHORIZED') {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string) {
    super(403, 'FORBIDDEN', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, 'NOT_FOUND', message);
  }
}

export class ConflictError extends AppError {
  /** Every conflict in the PRD has its own code (INSUFFICIENT_SEATS, EMAIL_TAKEN, ...), so the caller names it. */
  constructor(code: string, message: string) {
    super(409, code, message);
  }
}

/** express.json() reports a body it cannot parse with this `type`. */
const MALFORMED_JSON = 'entity.parse.failed';

/**
 * express.json() rejects a bad request body with an http-errors error: `expose` is true and
 * `status` is 4xx when the client is at fault. Those are the client's mistake, not a server error.
 */
function clientErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  if (!('expose' in error) || error.expose !== true) return undefined;
  if (!('status' in error) || typeof error.status !== 'number') return undefined;
  return error.status >= 400 && error.status < 500 ? error.status : undefined;
}

/** The messages are ours on purpose: the library's own text is never echoed to the client. */
function fromBodyParserError(error: object, status: number): AppError {
  if ('type' in error && error.type === MALFORMED_JSON) {
    return new ValidationError('Request body is not valid JSON');
  }
  if (status === 413) return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  if (status === 415) {
    return new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Request body encoding is not supported');
  }
  return new AppError(status, 'BAD_REQUEST', 'Request could not be processed');
}

function toAppError(error: unknown): AppError | undefined {
  if (error instanceof AppError) return error;
  const status = clientErrorStatus(error);
  if (status !== undefined) return fromBodyParserError(error as object, status);
  return undefined;
}

/** The one place errors become HTTP responses. Mount it last. */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    // The response has already started, so only Express can close the connection safely.
    next(error);
    return;
  }

  const appError = toAppError(error);
  if (!appError) {
    // Unexpected: log it for the operator, tell the client nothing about the internals.
    console.error(error);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
    return;
  }

  const { status, code, message, details } = appError;
  res.status(status).json({
    error: { code, message, ...(details === undefined ? {} : { details }) },
  });
};
