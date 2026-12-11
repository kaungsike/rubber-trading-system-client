import {
  expect,
  test,
  type APIRequestContext,
} from "@playwright/test";

import type { Session } from "./support/api";
import { resetE2eDatabase } from "./support/e2e-reset";
import { ensureE2eServer, stopE2eServer } from "./support/e2e-server";
import { collectBrowserErrors, signIn } from "./support/ui";

const E2E_API_URL = "http://127.0.0.1:8001/api/v1";

const E2E_OWNER_CREDENTIALS = {
  email: "e2e-owner@test.local",
  password: "e2e-owner-pass",
};

test.setTimeout(240_000);

async function e2eLogin(
  api: APIRequestContext,
  credentials: { email: string; password: string },
): Promise<Session> {
  const response = await api.post(`${E2E_API_URL}/auth/login`, {
    data: credentials,
  });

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

test.describe("Bugfix: prices saved popup placement", () => {
  let api: APIRequestContext;
  let owner: Session;

  test.beforeAll(async ({ playwright }) => {
    resetE2eDatabase();
    await ensureE2eServer();
    api = await playwright.request.newContext();
    owner = await e2eLogin(api, E2E_OWNER_CREDENTIALS);
  });

  test.afterAll(async () => {
    try {
      resetE2eDatabase();
    } finally {
      await api?.dispose();
      stopE2eServer();
    }
  });

  test("saved popup sits at the top of the content, never over the Save bar, and dismisses", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto("/prices");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Today's prices" }),
    ).toBeVisible();

    const priceInputs = page.locator("input[id^='price-']");
    await expect(priceInputs).toHaveCount(5);
    for (let i = 0; i < (await priceInputs.count()); i++) {
      const input = priceInputs.nth(i);
      if ((await input.inputValue()) === "") {
        await input.fill(String(4600 + i * 100));
      }
    }

    const saveButton = page.getByRole("button", { name: "Save prices" });
    await saveButton.click();

    const banner = page.locator("div.fixed.top-20");
    await expect(banner).toBeVisible();
    await expect(banner.getByText("Saved", { exact: true })).toBeVisible();

    const bannerBox = await banner.boundingBox();
    const saveBox = await saveButton.boundingBox();
    expect(bannerBox).not.toBeNull();
    expect(saveBox).not.toBeNull();
    if (bannerBox && saveBox) {
      // Top of the content area (below the 64px app header), clear of Save.
      expect(bannerBox.y).toBeLessThan(200);
      expect(bannerBox.y + bannerBox.height).toBeLessThanOrEqual(saveBox.y);
    }

    await page.screenshot({ path: "test-results/bugfix-prices-saved-390.png" });

    await banner.getByRole("button", { name: "Close" }).click();
    await expect(banner).toBeHidden();

    expect(errors).toEqual([]);
  });
});
