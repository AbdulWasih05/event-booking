// Runs in every Jest worker before the tests: points Prisma at the test DB, never the dev DB.
export const TEST_DATABASE_URL = 'file:./test.db';

process.env.DATABASE_URL = TEST_DATABASE_URL;
