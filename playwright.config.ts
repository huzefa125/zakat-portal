import { defineConfig } from "@playwright/test";
import { BASE, PORT, serverEnv } from "./e2e/env";

/**
 * End-to-end tests: `npx playwright test`. They start their own site on port
 * 3200 and worker, with their own database and email saved as files, so they
 * are safe to run while the normal dev server is up. Needs `npm run db:up`.
 */
export default defineConfig({
  testDir: "e2e",
  // One shared database, so one test at a time.
  workers: 1,
  fullyParallel: false,
  // The dev server compiles each page the first time it is opened.
  timeout: 180_000,
  expect: { timeout: 20_000 },
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  globalTeardown: "./e2e/teardown.ts",
  use: {
    baseURL: BASE,
    // Uses the installed Edge, so no browser download is needed.
    channel: process.env.E2E_CHANNEL || "msedge",
    viewport: { width: 1280, height: 900 },
    navigationTimeout: 120_000,
    actionTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      // Resets the test database, then starts the site.
      command: `npx tsx e2e/prepare.ts && npx next dev -p ${PORT}`,
      url: `${BASE}/en`,
      env: serverEnv,
      timeout: 300_000,
      reuseExistingServer: false,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      command: "npx tsx src/worker/index.ts",
      env: serverEnv,
      wait: { stdout: /worker ready/ },
      timeout: 120_000,
      reuseExistingServer: false,
    },
  ],
});
