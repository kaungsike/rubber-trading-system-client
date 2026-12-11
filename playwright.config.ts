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
      testMatch: /.*(form-flow|help|stage1|stage2-prices-core|stage3-buy-core|stage4-owe-core|bugfix-layout-core|purchase-unsaved).*\.spec\.ts/,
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
      // ensure the production e2e client on port 3001 themselves (see
      // tests/support/e2e-server.ts: `next build` into the separate
      // `.next-e2e` distDir, then `next start -p 3001`; never `next dev`, so a
      // normal dev server on `.next` can keep running alongside).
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
      testMatch: /.*(voucher-keys|print-voucher|stage2-prices-write|stage3-buy-write|stage4-pay-write|bugfix-layout-write).*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3001" },
    },
    {
      // Dev-mode project: runs against `next dev` on port 3002 (own
      // .next-dev-hydration distDir, e2e API on 8001) because hydration
      // warnings are only printed by the development React build.
      name: "hydration",
      testMatch: /hydration.*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3002" },
    },
  ],
});