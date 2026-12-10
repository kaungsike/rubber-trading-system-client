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

function yangonToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Yangon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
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
  items?: {
    rubber_type_id: number | string;
    weight_in_lb: string;
    price_per_lb: number;
    line_total: number;
  }[];
};

async function latestPurchaseByVoucher(
  api: APIRequestContext,
  owner: Session,
  voucherNo: string,
): Promise<Purchase> {
  const list = await e2eApiCall<{ items: Purchase[] }>(
    api,
    owner,
    "GET",
    "/purchases?per_page=50",
  );
  const found = list.items.find((p) => p.voucher_no === voucherNo);
  if (!found) throw new Error(`Purchase ${voucherNo} not found via API.`);
  return e2eApiCall<Purchase>(api, owner, "GET", `/purchases/${found.id}`);
}

async function pickSeller(page: Page, sellerName: string): Promise<void> {
  await page.getByLabel("Choose a seller").selectOption({ label: sellerName });
  const optionValue = await page
    .locator("option", { hasText: sellerName })
    .first()
    .getAttribute("value");
  expect(optionValue).toBeTruthy();
  await expect(page.getByLabel("Choose a seller")).toHaveValue(
    optionValue as string,
  );
}

async function saveAndConfirm(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Save and print voucher" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Saved" })).toBeVisible();
  const voucherText = await page.getByText(/P-2026-\d+/).first().textContent();
  return (voucherText ?? "").trim();
}

test.describe("Stage 3: buying flow (write)", () => {
  let api: APIRequestContext;
  let owner: Session;
  let seller: Seller;
  let rss1Id: string;
  let rss2Id: string;

  test.beforeAll(async ({ playwright }) => {
    resetE2eDatabase();
    await ensureE2eServer();
    api = await playwright.request.newContext();
    owner = await e2eLogin(api, E2E_OWNER_CREDENTIALS);

    const sellers = await e2eApiCall<{ items: Seller[] }>(
      api,
      owner,
      "GET",
      "/sellers?is_active=true&per_page=100",
    );
    const first = sellers.items[0];
    if (!first) throw new Error("No active seller in e2e dataset.");
    seller = first;

    const types = await e2eApiCall<{ items: RubberType[] }>(
      api,
      owner,
      "GET",
      "/rubber-types?is_active=true&per_page=100",
    );
    const rss1 = types.items.find((t) => t.code === "RSS1");
    const rss2 = types.items.find((t) => t.code === "RSS2");
    if (!rss1 || !rss2) throw new Error("RSS1/RSS2 rubber types missing.");
    rss1Id = String(rss1.id);
    rss2Id = String(rss2.id);

    // RSS2 has no price today after reset; price it so it can be bought.
    await e2eApiCall(api, owner, "PUT", "/daily-prices", {
      date: yangonToday(),
      prices: [{ rubber_type_id: Number(rss2Id), price_per_lb: 4600 }],
    });
  });

  test.afterAll(async () => {
    try {
      resetE2eDatabase();
    } finally {
      await api?.dispose();
      stopE2eServer();
    }
  });

  test("full flow: seller, two rubber types, partial payment, confirm, success, voucher correct", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/purchases/new");
    await expect(page.getByRole("main").getByRole("heading", { name: "Buy rubber" })).toBeVisible();

    await pickSeller(page, seller.name);
    await expect(page.getByRole("button", { name: seller.name }).first()).toBeVisible();

    await page.getByRole("button", { name: /RSS1/ }).click();
    await page.locator("input[id^='buy-weight-']").first().fill("45.50");
    await expect(page.getByText("204,750 Ks").first()).toBeVisible();

    await page.getByRole("button", { name: /RSS2/ }).click();
    await page.locator("input[id^='buy-weight-']").nth(1).fill("10");
    await expect(page.getByText("55.50 lb")).toBeVisible();
    await expect(page.getByText("250,750 Ks").first()).toBeVisible();

    await page.screenshot({ path: "test-results/buy-filled-390px.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: "test-results/buy-filled-1280px.png", fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });

    await page.getByRole("radio", { name: "Pay part" }).click();
    await page.getByLabel("Amount to pay (Ks)").fill("100,000");
    await expect(page.getByText("Remaining 150,750 Ks")).toBeVisible();

    await page.getByRole("button", { name: "Save and print voucher" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      `Buy rubber 55.50 lb from ${seller.name}, total 250,750 Ks, paying 100,000 Ks, remaining 150,750 Ks.`,
    );
    await page.screenshot({ path: "test-results/buy-confirm-390px.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: "test-results/buy-confirm-1280px.png", fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });

    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Saved" })).toBeVisible();
    const voucherNo = (await page.getByText(/P-2026-\d+/).first().textContent())?.trim();
    expect(voucherNo).toMatch(/^P-2026-\d+$/);
    await expect(page.getByText(seller.name).first()).toBeVisible();
    await expect(page.getByText("250,750 Ks")).toBeVisible();
    await expect(page.getByText("100,000 Ks")).toBeVisible();
    await expect(page.getByText("150,750 Ks")).toBeVisible();

    await page.screenshot({ path: "test-results/buy-success-390px.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.screenshot({ path: "test-results/buy-success-1280px.png", fullPage: true });

    const purchase = await latestPurchaseByVoucher(api, owner, voucherNo ?? "");
    expect(purchase.total_amount).toBe(250750);
    expect(purchase.paid_amount).toBe(100000);
    expect(purchase.balance).toBe(150750);
    expect(purchase.items).toHaveLength(2);
    const itemByType = new Map(
      (purchase.items ?? []).map((i) => [String(i.rubber_type_id), i]),
    );
    expect(itemByType.get(rss1Id)).toMatchObject({
      weight_in_lb: "45.50",
      price_per_lb: 4500,
      line_total: 204750,
    });
    expect(itemByType.get(rss2Id)).toMatchObject({
      weight_in_lb: "10.00",
      price_per_lb: 4600,
      line_total: 46000,
    });

    await page.goto(`/purchases/${purchase.id}/print`);
    await expect(page.getByText(voucherNo ?? "").first()).toBeVisible();
    await expect(page.getByText(seller.name).first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("same seller again: blank form with the same seller pre-selected", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);
    await page.goto("/purchases/new");
    await pickSeller(page, seller.name);

    await page.getByRole("button", { name: /RSS1/ }).click();
    await page.locator("input[id^='buy-weight-']").first().fill("10");
    const firstVoucher = await saveAndConfirm(page);

    await page.getByRole("button", { name: "Buy from this seller again" }).click();
    await expect(page.getByRole("main").getByRole("heading", { name: "Buy rubber" })).toBeVisible();
    await expect(page.locator("input[id^='buy-weight-']")).toHaveCount(0);
    const selectedValue = await page.getByLabel("Choose a seller").inputValue();
    const sellerOptionValue = await page
      .locator("option", { hasText: seller.name })
      .first()
      .getAttribute("value");
    expect(selectedValue).toBe(sellerOptionValue);

    await page.getByRole("button", { name: /RSS1/ }).click();
    await page.locator("input[id^='buy-weight-']").first().fill("5");
    const secondVoucher = await saveAndConfirm(page);
    expect(secondVoucher).not.toBe(firstVoucher);

    const purchase = await latestPurchaseByVoucher(api, owner, secondVoucher);
    expect(purchase.total_amount).toBe(22500);
    expect(purchase.paid_amount).toBe(22500);
    expect(purchase.balance).toBe(0);

    expect(errors).toEqual([]);
  });

  test("unpaid flow: pay nothing yet leaves the full amount remaining", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);
    await page.goto("/purchases/new");
    await pickSeller(page, seller.name);

    await page.getByRole("button", { name: /RSS1/ }).click();
    await page.locator("input[id^='buy-weight-']").first().fill("10");
    await page.getByRole("radio", { name: "Pay nothing yet" }).click();
    await expect(page.getByText("Remaining 45,000 Ks")).toBeVisible();

    await page.getByRole("button", { name: "Save and print voucher" }).click();
    await expect(page.getByRole("dialog")).toContainText("paying 0 Ks");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Saved" })).toBeVisible();

    const voucherNo = (await page.getByText(/P-2026-\d+/).first().textContent())?.trim();
    const purchase = await latestPurchaseByVoucher(api, owner, voucherNo ?? "");
    expect(purchase.total_amount).toBe(45000);
    expect(purchase.paid_amount).toBe(0);
    expect(purchase.balance).toBe(45000);

    expect(errors).toEqual([]);
  });

  test("new seller sheet: creates a seller and selects it", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);
    await page.goto("/purchases/new");

    const newName = `New E2E Seller ${Date.now()}`.slice(0, 40);
    await page.getByRole("button", { name: /New seller/ }).click();
    await page.getByLabel("Name", { exact: true }).fill(newName);
    await page.getByLabel(/Phone/).fill("0912345678");
    await page.getByRole("button", { name: "Add seller" }).click();

    await expect(page.getByLabel("Name", { exact: true })).toBeHidden();
    const selectedText = await page
      .getByLabel("Choose a seller")
      .locator("option:checked")
      .textContent();
    expect((selectedText ?? "").trim()).toBe(newName);

    const sellers = await e2eApiCall<{ items: Seller[] }>(
      api,
      owner,
      "GET",
      "/sellers?per_page=100",
    );
    expect(sellers.items.some((s) => s.name === newName)).toBe(true);

    await page.getByRole("button", { name: /RSS1/ }).click();
    await page.locator("input[id^='buy-weight-']").first().fill("1");
    const voucherNo = await saveAndConfirm(page);
    await expect(page.getByText(newName)).toBeVisible();
    const purchase = await latestPurchaseByVoucher(api, owner, voucherNo);
    expect(purchase.total_amount).toBe(4500);

    expect(errors).toEqual([]);
  });
});
