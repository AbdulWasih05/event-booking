import { z } from 'zod';
import { MAX_INT32 } from '../shared/schemas';

// BR-2. The upper bound is the column's: above it the database would fail (a 500) before BR-3 could answer.
export const bookTicketsSchema = z.strictObject({
  tickets: z.number().int().min(1).max(MAX_INT32),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
