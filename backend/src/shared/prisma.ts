import { PrismaClient } from '@prisma/client';

/**
 * The URL with `connection_limit=1`, unless it already sets a limit.
 * Plain string handling on purpose: `new URL()` rewrites a relative `file:./dev.db`.
 */
export function withSingleConnection(databaseUrl: string): string {
  if (databaseUrl.includes('connection_limit=')) return databaseUrl;
  const separator = databaseUrl.includes('?') ? '&' : '?';
  return `${databaseUrl}${separator}connection_limit=1`;
}

/** SQLite has one writer: a single connection makes transactions queue instead of timing out. */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({ datasourceUrl: withSingleConnection(databaseUrl) });
}
