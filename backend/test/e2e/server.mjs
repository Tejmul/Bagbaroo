// Starts the API for the browser tests in ../frontend/tests, with fake providers and a database of its own.
// Everything here is thrown away and made again on each start. Run `pnpm build` first.
import { execFileSync, spawn } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { Redis } from 'ioredis';
import pg from 'pg';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATABASE = 'travel_e2e';
const server = process.env.E2E_DATABASE_SERVER ?? 'localhost:5434';
const owner = `postgresql://travel:travel_local_only@${server}`;
const redisUrl = process.env.E2E_REDIS_URL ?? 'redis://localhost:6380/2';

async function sql(database, ...statements) {
  const client = new pg.Client({ connectionString: `${owner}/${database}` });
  await client.connect();
  for (const s of statements) await client.query(s);
  await client.end();
}
await sql('travel', `DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`, `CREATE DATABASE ${DATABASE} OWNER travel`);
await sql(
  DATABASE,
  'REVOKE CREATE ON SCHEMA public FROM PUBLIC',
  'GRANT USAGE ON SCHEMA public TO travel_api',
  'ALTER DEFAULT PRIVILEGES FOR ROLE travel IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO travel_api',
  'ALTER DEFAULT PRIVILEGES FOR ROLE travel IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO travel_api',
);
const redis = new Redis(redisUrl);
await redis.flushdb();
await redis.quit();

// The seed writes the sign-in details to .data/ in its working folder; the tests read them from here.
const work = join(root, '.data', 'e2e');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const local = config({ quiet: true, processEnv: {}, path: join(root, '.env') }).parsed ?? {};
const env = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  TMPDIR: process.env.TMPDIR,
  NODE_ENV: 'development',
  PORT: '4000',
  TRUST_PROXY_HOPS: '0',
  DATABASE_URL: `postgresql://travel_api:travel_api_local_only@${server}/${DATABASE}`,
  REDIS_URL: redisUrl,
  FRONTEND_ORIGINS: 'http://localhost:3100',
  JWT_SECRET: 'browser-tests-only-browser-tests-only',
  TOTP_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString('base64'),
  ADMIN_EMAIL: 'admin@travel.local',
  ADMIN_INITIAL_PASSWORD: 'quiet-harbour-lantern-42',
  OTP_PROVIDER: 'fake',
  OTP_DEV_CODE: '123456',
  SMS_PROVIDER: 'fake',
  EMAIL_PROVIDER: 'fake',
  EMAIL_FROM: 'Travel <test@travel.local>',
  STORAGE_PROVIDER: 'local',
  BOT_CHECK_PROVIDER: 'fake',
  LOCAL_STORAGE_DIR: join(work, 'files'),
  LOCAL_STORAGE_PORT: '4001',
  BUSINESS_NAME: 'Travel',
  JOBS_ENABLED: 'true',
  DEMO_LOGIN: 'true',
  CHROMIUM_PATH: process.env.CHROMIUM_PATH ?? local.CHROMIUM_PATH ?? '/usr/bin/chromium',
};
execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
  cwd: root,
  env: { ...env, MIGRATION_DATABASE_URL: `${owner}/${DATABASE}` },
  stdio: ['ignore', 'ignore', 'inherit'],
});
execFileSync(process.execPath, [join(root, 'dist/seed/seed.js')], { cwd: work, env, stdio: 'inherit' });
const api = spawn(process.execPath, [join(root, 'dist/main.js')], { cwd: work, env, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => api.kill(signal));
api.on('exit', (code) => process.exit(code ?? 0));
