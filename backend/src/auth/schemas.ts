import { z } from 'zod';

export const ROLES = ['USER', 'ADMIN'] as const;

export type Role = (typeof ROLES)[number];

const MAX_PASSWORD_BYTES = 72;

const email = z.string().trim().toLowerCase();

export const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: email.pipe(z.email()),
    // bcrypt ignores everything after 72 bytes, so a longer password would be silently cut.
    // The limit is in UTF-8 bytes, not characters: a multi-byte character counts more than once.
    password: z
      .string()
      .min(8)
      .refine((value) => Buffer.byteLength(value, 'utf8') <= MAX_PASSWORD_BYTES, {
        message: `Password must be at most ${MAX_PASSWORD_BYTES} bytes`,
      }),
  })
  .strict();

// Login does not repeat the register rules: a value that breaks them simply matches no user.
export const loginSchema = z
  .object({
    email,
    password: z.string(),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
