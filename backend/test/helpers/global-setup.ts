import { execFileSync } from 'node:child_process';
import { OWNER_URL } from './settings.js';

export default function setup() {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, MIGRATION_DATABASE_URL: OWNER_URL },
    stdio: 'pipe',
  });
}
