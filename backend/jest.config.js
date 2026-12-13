/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  globalSetup: '<rootDir>/tests/helpers/globalSetup.ts',
  setupFiles: ['<rootDir>/tests/helpers/testEnv.ts'],
  // All test files share one SQLite file, so they must not run in parallel.
  maxWorkers: 1,
  // The default 5 s is too tight for the DB reset hook on a loaded machine or a slow CI runner.
  testTimeout: 15000,
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts'],
};
