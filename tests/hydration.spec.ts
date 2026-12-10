import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import { resetE2eDatabase } from "./support/e2e-reset";
import { ensureDevServer, stopDevServer } from "./support/dev-server";
import { apiCall, login, type Session } from "./support/api";

const API_URL = "http://127.0.0.1:8001/api/v1";
const OWNER = { email: "e2e-owner@test.local", password: "e2e-owner-pass" };
const HYDRATION_PATTERN = /hydrat|didn't match/i;

let api: APIRequestContext;
let owner: Session;
let purchaseId: string | number;
let sellerId: string | number;

test.beforeAll(async ({ playwright }) => {
  await resetE2eDatabase();
  await ensureDevServer();
  api = await playwright.request.newContext({ baseURL: API_URL });
  owner = await login(api, OWNER);
  const purchases = await apiCall<{
    items: Array<{ id: string | number; seller_id: string | number }>;
  }>(api, owner, "GET", "/purchases?per_page=5");
  purchaseId = purchases.items[0].id;
  sellerId = purchases.items[0].seller_id;
});

test.afterAll(async () => {
  try {
    await resetE2eDatabase();
  } finally {
    await api.dispose();
    stopDevServer();
  }
});

function collectMessages(page: Page): string[] {
  const messages: string[] = [];
  page.on("console", (message) => {
    messages.push(message.text());
  });
  page.on("pageerror", (error) => {
    messages.push(error.message);
  });
  return messages;
}

for (const authed of [false, true]) {
  for (const locale of ["en", "my"] as const) {
    for (const width of [390, 1280]) {
      test(`no hydration warnings (${authed ? "logged in" : "logged out"}, ${locale}, ${width}px)`, async ({
        context,
        page,
      }) => {
        test.setTimeout(300_000);
        await page.setViewportSize({ width, height: 844 });
        await context.addCookies([
          {
            name: "NEXT_LOCALE",
            value: locale,
            domain: "localhost",
            path: "/",
          },
        ]);
        if (authed) {
          await context.addInitScript(
            (session) => {
              window.localStorage.setItem(
                "rts.auth",
                JSON.stringify({
                  token: session.token,
                  user: session.user,
                  role: session.user.role,
                }),
              );
            },
            { token: owner.token, user: owner.user, role: owner.user.role },
          );
        }

        const messages = collectMessages(page);
        const paths = [
          "/login",
          "/",
          "/purchases/new",
          "/prices",
          "/more",
          `/purchases/${purchaseId}`,
          `/purchases/${purchaseId}/print`,
          "/pay-sellers",
          `/pay-sellers/${sellerId}`,
        ];
        const failures: string[] = [];

        for (const path of paths) {
          const before = messages.length;
          await page.goto(path, { waitUntil: "networkidle", timeout: 90_000 });
          await page.waitForTimeout(1000);
          const pageMessages = messages
            .slice(before)
            .filter((message) => HYDRATION_PATTERN.test(message));
          for (const message of pageMessages) {
            failures.push(`${path}: ${message}`);
          }
        }

        expect(
          failures,
          `hydration warnings:\n${failures.join("\n")}`,
        ).toEqual([]);

        // The switcher must show the current language on first paint.
        const switcherText = await page
          .locator("[data-lang-switcher]")
          .first()
          .textContent();
        expect(switcherText).toContain(locale === "my" ? "မြန်မာ" : "English");
      });
    }
  }
}
