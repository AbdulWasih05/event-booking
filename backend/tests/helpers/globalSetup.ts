import { execSync } from 'node:child_process';
import { TEST_DATABASE_URL } from './testEnv';

/** Applies all migrations to the test DB once per Jest run. */
export default function globalSetup(): void {
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });
}
