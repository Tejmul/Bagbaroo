import { defineConfig } from "@playwright/test";

/**
 * Runs the real website against the real API with fake providers.
 * Needs `docker compose up`, `pnpm build` in both projects, and ports 3100, 4000 and 4001 free: stop the dev servers first.
 */
export default defineConfig({
  testDir: "tests",
  outputDir: "test-results",
  workers: 1,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3100",
    channel: "chrome",
    actionTimeout: 15_000,
    navigationTimeout: 15_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "pnpm -s e2e:server",
      cwd: "../backend",
      url: "http://localhost:4000/api/v1/health",
      timeout: 120_000,
      reuseExistingServer: !!process.env.E2E_REUSE,
    },
    {
      // Answers kept from an earlier run belong to a database that no longer exists.
      command: "rm -rf .next/cache/fetch-cache && pnpm start",
      url: "http://localhost:3100",
      timeout: 60_000,
      reuseExistingServer: !!process.env.E2E_REUSE,
    },
  ],
});
