import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ValidationError } from '../errors';

const REQUEST_PARTS = ['params', 'query', 'body'] as const;

type RequestPart = (typeof REQUEST_PARTS)[number];

export type RequestSchemas = Partial<Record<RequestPart, ZodType>>;

export interface ValidationDetail {
  /** Where the problem is, for example `body.tickets` or `query.from`. */
  path: string;
  message: string;
}

/**
 * Checks the given parts of the request against their zod schemas.
 * Parsed values land in `res.locals.validated` (`{ params?, query?, body? }`), because Express 5
 * makes `req.query` read-only and one place for all three is simpler than two.
 * Any failure becomes a single 400 VALIDATION_ERROR listing every failing field.
 */
export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, res, next) => {
    const validated: Partial<Record<RequestPart, unknown>> = {};
    const details: ValidationDetail[] = [];

    for (const part of REQUEST_PARTS) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part]);
      if (result.success) {
        validated[part] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({ path: [part, ...issue.path].join('.'), message: issue.message });
        }
      }
    }

    if (details.length > 0) {
      throw new ValidationError('Request validation failed', details);
    }

    res.locals.validated = validated;
    next();
  };
}
