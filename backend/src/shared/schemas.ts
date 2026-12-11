import { z } from 'zod';

// Prisma's Int is 32-bit: a larger number is a database error (a 500), so it is refused first as a 400.
export const MAX_INT32 = 2_147_483_647;

/** The `:id` of any route. Every id in the schema is a uuid. */
export const idParamsSchema = z.strictObject({ id: z.uuid() });

export type IdParams = z.infer<typeof idParamsSchema>;
