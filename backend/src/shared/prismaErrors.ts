import { Prisma } from '@prisma/client';

/** The Prisma error codes the services turn into API errors. */
export const PRISMA_ERROR = {
  uniqueConstraint: 'P2002',
  foreignKeyConstraint: 'P2003',
  recordNotFound: 'P2025',
} as const;

type PrismaErrorCode = (typeof PRISMA_ERROR)[keyof typeof PRISMA_ERROR];

/** True when the database (not our code) refused the write for this reason. */
export function isPrismaError(error: unknown, code: PrismaErrorCode): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}
