import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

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

function yangonToday(offsetDays = 0): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() + offsetDays * 86_400_000));
}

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
  method: "GET" | "POST" | "PUT",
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
  return (JSON.parse(text) as { data: T }).data;
}

type Seller = { id: number | string; name: string };
type RubberType = { id: number | string; code: string };
type Purchase = {
  id: number | string;
  voucher_no: string;
  total_amount: number;
  paid_amount: number;
  balance: number;
  status?: string;
};
type SellerSummary = {
  outstanding_balance: number;
  total_paid: number;
  total_bought: number;
};

const PURCHASE_TOTAL = 45000; // 10 lb at 4,500 Ks/lb

function purchasePayload(sellerId: number | string, rubberTypeId: number | string, date: string) {
  return {
    seller_id: sellerId,
    purchase_date: date,
    note: "Stage 4 e2e purchase",
    items: [
      {
        rubber_type_id: rubberTypeId,
        weight_in_lb: "10.00",
        price_per_lb: 4500,
      },
    ],
  };
}

async function confirmPay(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Pay", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Paid" })).toBeVisible();
}

test.describe("Stage 4: paying sellers (write)", () => {
  let api: APIRequestContext;
  let owner: Session;
  let seller: Seller;
  let rubberTypeId: string;
  let first: Purchase;
  let second: Purchase;

  test.beforeAll(async ({ playwright }) => {
    resetE2eDatabase();
    await ensureE2eServer();
    api = await playwright.request.newContext();
    owner = await e2eLogin(api, E2E_OWNER_CREDENTIALS);

    const types = await e2eApiCall<{ items: RubberType[] }>(
      api,
      owner,
      "GET",
      "/rubber-types?is_active=true&per_page=100",
    );
    const rss1 = types.items.find((t) => t.code === "RSS1" || t.code === "RSS 1");
    if (!rss1) throw new Error("RSS1 rubber type missing from e2e dataset.");
    rubberTypeId = String(rss1.id);

    const sellerName = `Stage4 Pay Seller ${Date.now()}`.slice(0, 40);
    seller = await e2eApiCall<Seller>(api, owner, "POST", "/sellers", {
      name: sellerName,
      phone: "0912345678",
    });

    first = await e2eApiCall<Purchase>(
      api,
      owner,
      "POST",
      "/purchases",
      purchasePayload(seller.id, rubberTypeId, yangonToday(-2)),
    );
    second = await e2eApiCall<Purchase>(
      api,
      owner,
      "POST",
      "/purchases",
      purchasePayload(seller.id, rubberTypeId, yangonToday(-1)),
    );
    expect(Number(first.total_amount)).toBe(PURCHASE_TOTAL);
    expect(Number(first.balance)).toBe(PURCHASE_TOTAL);
    expect(Number(second.balance)).toBe(PURCHASE_TOTAL);
  });

  test.afterAll(async () => {
    try {
      resetE2eDatabase();
    } finally {
      await api?.dispose();
      stopE2eServer();
    }
  });

  test("part payment of 60,000 Ks splits oldest-first 45,000 + 15,000 and leaves 30,000 Ks", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/pay-sellers");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Money I owe sellers" }),
    ).toBeVisible();
    await expect(page.getByText(seller.name)).toBeVisible();
    await expect(page.getByText("90,000 Ks")).toBeVisible();

    const row = page
      .locator("div.rounded-2xl", { hasText: seller.name })
      .filter({ hasText: "90,000 Ks" });
    await row.getByRole("link", { name: /Pay/ }).click();

    await expect(page.getByRole("heading", { name: seller.name })).toBeVisible();
    await expect(page.getByText("90,000 Ks").first()).toBeVisible();

    await page.getByRole("button", { name: "View vouchers" }).click();
    await expect(page.getByText(first.voucher_no, { exact: true })).toBeVisible();
    await expect(page.getByText(second.voucher_no, { exact: true })).toBeVisible();

    await page.screenshot({ path: "test-results/pay-screen-390px.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: "test-results/pay-screen-1280px.png", fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });

    // Overpaying is blocked in the UI before anything is sent.
    await page.locator("label", { hasText: "Pay part" }).first().evaluate((el) => (el as HTMLElement).click());
    await page.getByRole("textbox", { name: "Amount (Ks)" }).fill("90,001");
    await expect(
      page.getByText("The amount is more than the remaining balance."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Pay", exact: true })).toBeDisabled();

    await page.getByRole("textbox", { name: "Amount (Ks)" }).fill("60,000");
    await expect(page.getByText("Remaining after payment: 30,000 Ks")).toBeVisible();
    await expect(
      page.getByText(`Pay 45,000 Ks on voucher ${first.voucher_no}`),
    ).toBeVisible();
    await expect(
      page.getByText(`Pay 15,000 Ks on voucher ${second.voucher_no}`),
    ).toBeVisible();

    await page.getByRole("button", { name: "Pay", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      `Pay 60,000 Ks to ${seller.name}. Remaining after payment: 30,000 Ks.`,
    );
    await page.screenshot({ path: "test-results/pay-confirm-390px.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: "test-results/pay-confirm-1280px.png", fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });

    await confirmPay(page);
    await expect(page.getByText("Amount paid")).toBeVisible();
    await expect(page.getByText("60,000 Ks")).toBeVisible();
    await expect(page.getByText("Remaining now")).toBeVisible();
    await expect(page.getByText("30,000 Ks")).toBeVisible();

    await page.screenshot({ path: "test-results/pay-success-390px.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: "test-results/pay-success-1280px.png", fullPage: true });

    const firstAfter = await e2eApiCall<Purchase>(api, owner, "GET", `/purchases/${first.id}`);
    expect(Number(firstAfter.paid_amount)).toBe(45000);
    expect(Number(firstAfter.balance)).toBe(0);

    const secondAfter = await e2eApiCall<Purchase>(
      api,
      owner,
      "GET",
      `/purchases/${second.id}`,
    );
    expect(Number(secondAfter.paid_amount)).toBe(15000);
    expect(Number(secondAfter.balance)).toBe(30000);

    const summary = await e2eApiCall<SellerSummary>(
      api,
      owner,
      "GET",
      `/sellers/${seller.id}/summary`,
    );
    expect(Number(summary.total_paid)).toBe(60000);
    expect(Number(summary.outstanding_balance)).toBe(30000);

    expect(errors).toEqual([]);
  });

  test("paying the rest settles the second voucher and removes the seller from the owed list", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);

    await page.goto(`/pay-sellers/${seller.id}`);
    await expect(page.getByRole("heading", { name: seller.name })).toBeVisible();
    await expect(page.getByText("30,000 Ks").first()).toBeVisible();

    // Pay all is the default mode.
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(
      `Pay 30,000 Ks to ${seller.name}. Remaining after payment: 0 Ks.`,
    );
    await confirmPay(page);
    await expect(page.getByText("0 Ks", { exact: true })).toBeVisible();

    const secondAfter = await e2eApiCall<Purchase>(
      api,
      owner,
      "GET",
      `/purchases/${second.id}`,
    );
    expect(Number(secondAfter.paid_amount)).toBe(45000);
    expect(Number(secondAfter.balance)).toBe(0);

    const summary = await e2eApiCall<SellerSummary>(
      api,
      owner,
      "GET",
      `/sellers/${seller.id}/summary`,
    );
    expect(Number(summary.outstanding_balance)).toBe(0);

    await page.goto("/pay-sellers");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Money I owe sellers" }),
    ).toBeVisible();
    await expect(page.getByText(seller.name)).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("a new 45,000 Ks purchase blocks a 45,001 Ks payment and records nothing", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);

    const third = await e2eApiCall<Purchase>(
      api,
      owner,
      "POST",
      "/purchases",
      purchasePayload(seller.id, rubberTypeId, yangonToday(-1)),
    );
    expect(Number(third.balance)).toBe(PURCHASE_TOTAL);

    await page.goto(`/pay-sellers/${seller.id}`);
    await expect(page.getByRole("heading", { name: seller.name })).toBeVisible();
    await page.locator("label", { hasText: "Pay part" }).first().evaluate((el) => (el as HTMLElement).click());
    await page.getByRole("textbox", { name: "Amount (Ks)" }).fill("45,001");
    await expect(
      page.getByText("The amount is more than the remaining balance."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Pay", exact: true })).toBeDisabled();

    await page.getByRole("textbox", { name: "Amount (Ks)" }).fill("45,000");
    await expect(page.getByText("Remaining after payment: 0 Ks")).toBeVisible();
    await expect(page.getByRole("button", { name: "Pay", exact: true })).toBeEnabled();

    const thirdAfter = await e2eApiCall<Purchase>(api, owner, "GET", `/purchases/${third.id}`);
    expect(Number(thirdAfter.paid_amount)).toBe(0);
    expect(Number(thirdAfter.balance)).toBe(PURCHASE_TOTAL);

    expect(errors).toEqual([]);
  });
});
