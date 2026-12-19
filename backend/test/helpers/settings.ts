/** The local containers from docker-compose.yml. Continuous integration can point elsewhere. */
export const OWNER_URL =
  process.env.TEST_MIGRATION_DATABASE_URL ?? 'postgresql://travel:travel_local_only@localhost:5434/travel_test';
export const API_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://travel_api:travel_api_local_only@localhost:5434/travel_test';
export const REDIS_URL = process.env.TEST_REDIS_URL ?? 'redis://localhost:6380/1';
export const ORIGIN = 'http://localhost:3100';
export const ADMIN = { email: 'boss@example.com', password: 'a-long-admin-password-1' };

// Tests empty this database. Never let them near another one.
if (!new URL(OWNER_URL).pathname.endsWith('_test'))
  throw new Error('Tests only run against a database whose name ends in _test');
