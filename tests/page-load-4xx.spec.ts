import { expect, test, type APIRequestContext } from "@playwright/test";

import type { Session } from "./support/api";
import { ensureE2eServer, stopE2eServer } from "./support/e2e-server";
import { signIn } from "./support/ui";

const E2E_API_URL = "http://127.0.0.1:8001/api/v1";

const E2E_OWNER_CREDENTIALS = {
  email: "e2e-owner@test.local",
  password: "e2e-owner-pass",
};

const ROUTES = [
  "/dashboard",
  "/prices",
  "/sellers",
  "/buyers",
  "/purchases",
  "/purchases/1",
  "/sales",
  "/sales/1",
  "/stock",
  "/expenses",
  "/reports?tab=profit",
  "/reports?tab=sales",
  "/reports?tab=purchases",
  "/reports?tab=stock",
  "/reports?tab=balances",
  "/reports?tab=expenses",
  "/reports?tab=rubberTypes",
  "/reports?tab=staff",
  "/reports?tab=lossMaking",
  "/pay-sellers",
  "/pay-sellers/1",
  "/help",
  "/settings",
];

async function e2eLogin(
  api: APIRequestContext,
  credentials: { email: string; password: string },
): Promise<Session> {
  const response = await api.post(`${E2E_API_URL}/auth/login`, { data: credentials });

  if (!response.ok()) {
    throw new Error(`Login failed for ${credentials.email}: ${response.status()}`);
  }

  const payload = (await response.json()) as {
    success?: boolean;
    data?: { token?: string; user?: Session["user"] };
  };

  if (!payload.success || !payload.data?.token || !payload.data?.user) {
    throw new Error("Unexpected login response from E2E API.");
  }

  return { token: payload.data.token, user: payload.data.user };
}

test.describe("page loads produce no 4xx responses", () => {
  let api: APIRequestContext;
  let owner: Session;

  test.beforeAll(async ({ playwright }) => {
    await ensureE2eServer();
    api = await playwright.request.newContext();
    owner = await e2eLogin(api, E2E_OWNER_CREDENTIALS);
  });

  test.afterAll(async () => {
    await api?.dispose();
    stopE2eServer();
  });

  for (const locale of ["en", "my"] as const) {
    test(`no 4xx responses in ${locale}`, async ({ context, page }) => {
      const bad: string[] = [];
      const sameKey: string[] = [];

      page.on("response", (response) => {
        if (response.status() >= 400) {
          const request = response.request();
          bad.push(
            `${response.status()} ${request.method()} ${response.url()} ` +
              `body=${request.postData() ?? "(none)"}`,
          );
        }
      });
      page.on("console", (message) => {
        if (message.text().includes("same key")) {
          sameKey.push(message.text());
        }
      });

      await signIn(context, page, owner, locale);

      for (const route of ROUTES) {
        await page.goto(route, { waitUntil: "networkidle" });
        // Let client-side queries settle so their responses are observed.
        await page.waitForTimeout(500);
      }

      expect(bad).toEqual([]);
      expect(sameKey).toEqual([]);
    });
  }
});