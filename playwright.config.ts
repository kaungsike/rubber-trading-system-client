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
  },
  projects: [
    {
      name: "core",
      testMatch: /.*(form-flow|print).*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "audit",
      testMatch: /mobile-audit\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "clean-data",
      testMatch: /clean-data\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3001" },
      webServer: {
        command: "npm run dev:clean",
        url: "http://localhost:3001",
        port: 3001,
        reuseExistingServer: true,
        timeout: 180_000,
      },
      globalSetup: "./tests/global-setup-clean-data.ts",
    },
  ],
});
