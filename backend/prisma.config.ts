import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Migrations use the owner account; the running API uses DATABASE_URL, which cannot change the schema.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.MIGRATION_DATABASE_URL ?? 'postgresql://unset' },
});
