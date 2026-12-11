import { createPrismaClient } from '../../src/shared/prisma';
import { TEST_DATABASE_URL } from './testEnv';

export const prisma = createPrismaClient(TEST_DATABASE_URL);

/** Empties every table, children first so foreign keys hold. Call in beforeEach. */
export async function resetDb(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
