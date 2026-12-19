import 'reflect-metadata';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config } from 'dotenv';
import { ADMIN, API_URL, ORIGIN, REDIS_URL } from './settings.js';

// Only the browser path is taken from .env; everything else is fixed, so results do not depend on the machine.
const local = config({ quiet: true, processEnv: {} }).parsed ?? {};

Object.assign(process.env, {
  NODE_ENV: 'test',
  PORT: '0',
  TRUST_PROXY_HOPS: '1',
  DATABASE_URL: API_URL,
  REDIS_URL,
  FRONTEND_ORIGINS: ORIGIN,
  JWT_SECRET: 'test-only-secret-test-only-secret-test',
  TOTP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  ADMIN_EMAIL: ADMIN.email,
  OTP_PROVIDER: 'fake',
  OTP_DEV_CODE: '123456',
  SMS_PROVIDER: 'fake',
  EMAIL_PROVIDER: 'fake',
  EMAIL_FROM: 'Test <test@example.com>',
  STORAGE_PROVIDER: 'local',
  BOT_CHECK_PROVIDER: 'fake',
  LOCAL_STORAGE_DIR: join(tmpdir(), 'travel-test-files'),
  LOCAL_STORAGE_PORT: '4101',
  BUSINESS_NAME: 'Test Travel',
  JOBS_ENABLED: 'true',
  DEMO_LOGIN: 'true',
  CHROMIUM_PATH: process.env.CHROMIUM_PATH ?? local.CHROMIUM_PATH ?? '/usr/bin/chromium',
});
