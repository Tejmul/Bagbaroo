import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Tests run against the compiled app in dist/, because that is what carries Nest's metadata and the
// API description. They import from src/ for the types; the alias below swaps in the compiled file.
export default defineConfig({
  resolve: { alias: [{ find: /^(?:\.\.\/)+src\//, replacement: fileURLToPath(new URL('./dist/', import.meta.url)) }] },
  test: {
    include: ['test/**/*.spec.ts'],
    globalSetup: './test/helpers/global-setup.ts',
    setupFiles: './test/helpers/env.ts',
    fileParallelism: false, // one database, one Redis, one storage port
    testTimeout: 30_000,
    hookTimeout: 60_000,
    server: { deps: { external: [/\/dist\//] } },
  },
});
