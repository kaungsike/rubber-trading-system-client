import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  globalSetup: "./tests/global-setup.ts",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    // Use a system browser when PLAYWRIGHT_CHANNEL is set (e.g. "chrome" on
    // hosts whose OS is too new for the bundled Chromium build). When unset,
    // Playwright uses its bundled Chromium as before.
    ...(process.env.PLAYWRIGHT_CHANNEL
      ? { channel: process.env.PLAYWRIGHT_CHANNEL }
      : {}),
  },
  projects: [
    {
      name: "core",
      testMatch: /.*(form-flow|help|stage1).*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Self-hosted font checks run in their own project so they never sit
      // between the `my`-locale help test and the form-flow specs (a `my`
      // page load immediately before form-flow makes its combobox flaky).
      name: "font",
      testMatch: /.*font.*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "audit",
      testMatch: /mobile-audit\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // The clean-data project runs against the e2e API (port 8001). Its specs
      // start the `dev:clean` client on port 3001 themselves (see
      // tests/support/e2e-server.ts) because Next 16 allows only one dev server
      // per project directory, so a top-level `webServer` would break the
      // `core` project's external :3000 server.
      //
      // This project is READ-ONLY: it asserts the fixed e2e dataset and must
      // run only against a freshly reset database (see README). Write tests
      // live in the separate `clean-data-write` project.
      name: "clean-data",
      testMatch: /.*(clean-data|page-load-4xx).*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3001" },
    },
    {
      // WRITE tests. These mutate the e2e database, so they run in their own
      // project and reset the dataset themselves in beforeAll (see
      // tests/voucher-keys.spec.ts). Never run this project before the
      // read-only `clean-data` project without resetting afterwards.
      name: "clean-data-write",
      testMatch: /.*(voucher-keys|print-voucher).*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3001" },
    },
  ],
});