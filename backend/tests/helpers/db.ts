import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/** Empties every table, children first so foreign keys hold. Call in beforeEach. */
export async function resetDb(): Promise<void> {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
