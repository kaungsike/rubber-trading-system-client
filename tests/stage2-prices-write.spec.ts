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

test.setTimeout(180_000);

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

async function e2eApiCall<T>(
  api: APIRequestContext,
  session: Session,
  method: "GET" | "POST",
  path: string,
  data?: unknown,
): Promise<T> {
  const response = await api.fetch(`${E2E_API_URL}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${session.token}`,
      "Accept-Language": "en",
    },
    ...(data === undefined ? {} : { data }),
  });
  const text = await response.text();

  if (!response.ok()) {
    throw new Error(`API ${method} ${path} failed (${response.status()}): ${text}`);
  }

  const payload = JSON.parse(text) as { data: T };
  return payload.data;
}

test.describe("Stage 2: daily prices write flow + purchase guard", () => {
  let api: APIRequestContext;
  let owner: Session;

  test.beforeAll(async ({ playwright }) => {
    // This project writes to the e2e database, so start from a known reset
    // state before creating any data.
    resetE2eDatabase();
    await ensureE2eServer();
    api = await playwright.request.newContext();
    owner = await e2eLogin(api, E2E_OWNER_CREDENTIALS);
  });

  test.afterAll(async () => {
    try {
      // Leave the e2e database exactly as a fresh reset would, so the
      // read-only clean-data project can run again afterwards.
      resetE2eDatabase();
    } finally {
      await api?.dispose();
      stopE2eServer();
    }
  });

  test("set prices, save, success buttons, then purchase page disables a price-less type", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);

    await page.goto("/prices");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Today's prices" }),
    ).toBeVisible();

    // After a reset only RSS1 has today's price, so the missing-price
    // banner is shown and every other row's input starts empty.
    await expect(page.getByText("Some types missing prices")).toBeVisible();

    const priceInputs = page.locator("input[id^='price-']");
    await expect(priceInputs).toHaveCount(5);

    for (let i = 0; i < (await priceInputs.count()); i++) {
      const input = priceInputs.nth(i);
      if ((await input.inputValue()) === "") {
        await input.fill(String(4600 + i * 100));
      }
    }

    await page.getByRole("button", { name: "Save prices" }).click();

    const successBanner = page.locator("div.fixed.bottom-4");
    await expect(
      successBanner.getByRole("button", { name: "Buy rubber" }),
    ).toBeVisible();
    await expect(
      successBanner.getByRole("button", { name: "Home" }),
    ).toBeVisible();
    await expect(page.getByText("Today's prices set")).toBeVisible();

    await successBanner.getByRole("button", { name: "Buy rubber" }).click();
    await expect(page).toHaveURL(/\/purchases\/new/);

    // A brand-new active rubber type has no price today: the purchase form
    // must disable its option and link to /prices until a price is set.
    const suffix = `${Date.now()}`.slice(-8);
    await e2eApiCall(api, owner, "POST", "/rubber-types", {
      code: `NOPE${suffix}`,
      name_en: "Priceless E2E",
      name_my: "Priceless E2E",
      sort_order: 99,
    });

    await page.goto("/purchases/new");

    const pricesLink = page.getByRole("link", {
      name: "No daily price for this date. Enter the price manually.",
    });
    await expect(pricesLink).toBeVisible();
    await expect(pricesLink).toHaveAttribute("href", "/prices");

    await page.getByRole("combobox", { name: "Rubber type 1" }).click();

    const pricelessOption = page.getByRole("option", {
      name: /Priceless E2E/,
    });
    await expect(pricelessOption).toBeVisible();
    await expect(pricelessOption).toBeDisabled();
    await expect(pricelessOption).toContainText("(ဈေးမထည့်ရ)");

    await expect(
      page.getByRole("option", { name: "RSS1 — RSS 1" }),
    ).toBeEnabled();

    await page.keyboard.press("Escape");

    expect(errors).toEqual([]);
  });
});
