import { z } from 'zod';

const envSchema = z.object({
  // Short secrets make HS256 tokens guessable, so refuse them at startup.
  JWT_SECRET: z.string().min(16),
  DATABASE_URL: z.string().min(1),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

export interface Config {
  jwtSecret: string;
  databaseUrl: string;
  port: number;
}

/** Reads and checks the environment once at startup. Throws, naming every bad variable. */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment: ${problems.join('; ')}`);
  }

  const { JWT_SECRET, DATABASE_URL, PORT } = result.data;
  return { jwtSecret: JWT_SECRET, databaseUrl: DATABASE_URL, port: PORT };
}
