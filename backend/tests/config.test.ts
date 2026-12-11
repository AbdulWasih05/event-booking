import { loadConfig } from '../src/config';

const validEnv = {
  JWT_SECRET: 'a-long-random-string-for-signing-tokens',
  DATABASE_URL: 'file:./dev.db',
  PORT: '4000',
};

describe('loadConfig', () => {
  it('reads the JWT secret, database URL and port from the environment', () => {
    expect(loadConfig(validEnv)).toEqual({
      jwtSecret: 'a-long-random-string-for-signing-tokens',
      databaseUrl: 'file:./dev.db',
      port: 4000,
    });
  });

  it('defaults the port to 3000', () => {
    expect(loadConfig({ ...validEnv, PORT: undefined }).port).toBe(3000);
  });

  it('refuses to start without a JWT secret, naming the variable', () => {
    expect(() => loadConfig({ ...validEnv, JWT_SECRET: undefined })).toThrow(/JWT_SECRET/);
  });

  it('refuses a JWT secret too short to be safe', () => {
    expect(() => loadConfig({ ...validEnv, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('refuses to start without a database URL', () => {
    expect(() => loadConfig({ ...validEnv, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it('refuses a port that is not a number', () => {
    expect(() => loadConfig({ ...validEnv, PORT: 'http' })).toThrow(/PORT/);
  });
});
