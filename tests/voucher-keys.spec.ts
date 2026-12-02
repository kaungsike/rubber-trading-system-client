import { spawnSync } from "node:child_process";
import path from "node:path";

import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";

import type { Paginated, Session } from "./support/api";
import { yangonDate } from "./support/api";
import { ensureE2eServer, stopE2eServer } from "./support/e2e-server";

const E2E_API_URL = "http://127.0.0.1:8001/api/v1";
const E2E_BASE_URL = "http://localhost:3001";

// The API lives beside the client; `php artisan e2e:reset --env=e2e` restores
// the fixed e2e dataset this write project mutates.
const API_DIR = path.resolve(__dirname, "../../rubber-trading-system-api");

function resetE2eDatabase(): void {
  const result = spawnSync(
    "php",
    ["artisan", "e2e:reset", "--env=e2e"],
    { cwd: API_DIR, encoding: "utf8", shell: process.platform === "win32" },
  );

  if (result.error) {
    throw new Error(
      `Failed to run "php artisan e2e:reset --env=e2e" in ${API_DIR}: ` +
        `${result.error.message}`,
    );
  }

  if (result.status !== 0) {
    throw new Error(
      `"php artisan e2e:reset --env=e2e" failed (exit ${result.status}) in ` +
        `${API_DIR}:\n${result.stdout ?? ""}\n${result.stderr ?? ""}`,
    );
  }
}

const E2E_OWNER_CREDENTIALS = {
  email: "e2e-owner@test.local",
  password: "e2e-owner-pass",
};

type Lot = {
  id: number | string;
  voucher_no: string | null;
  remaining_lb: string;
  price_per_lb: number;
};

type CreatedPurchase = { id: number | string; voucher_no: string };
type CreatedSale = { id: number | string };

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
  method: "GET" | "POST" | "PATCH" | "DELETE",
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
  let payload:
    | { success: boolean; message?: string; data: T; errors?: unknown }
    | undefined;

  if (text) {
    try {
      payload = JSON.parse(text) as {
        success: boolean;
        message?: string;
        data: T;
        errors?: unknown;
      };
    } catch {
      payload = undefined;
    }
  }

  if (!response.ok() || payload?.success === false) {
    const errors = payload?.errors as { error_code?: string } | undefined;
    throw new Error(
      `API ${method} ${path} failed (${response.status()}): ` +
        `${errors?.error_code ?? payload?.message ?? text}`,
    );
  }

  if (!payload) {
    throw new Error(`API ${method} ${path} returned an empty response.`);
  }

  return payload.data;
}

async function signInVoucher(
  context: BrowserContext,
  page: Page,
  session: Session,
  locale: "en" | "my",
) {
  await context.addCookies([
    { name: "NEXT_LOCALE", value: locale, url: E2E_BASE_URL },
  ]);
  await page.addInitScript(
    ({ token, user }) => {
      window.localStorage.setItem(
        "rts.auth",
        JSON.stringify({ token, user, role: user.role }),
      );
    },
    { token: session.token, user: session.user },
  );
}

test.describe("voucher unique keys for repeated rubber types", () => {
  let api: APIRequestContext;
  let owner: Session;
  let purchaseId: number | string;
  let saleId: number | string;

  const PURCHASE_TOTAL = 36_300;
  const SALE_REVENUE = 35_000;

  test.beforeAll(async ({ playwright }) => {
    // This project writes to the e2e database, so start from a known reset
    // state before creating any data.
    resetE2eDatabase();
    await ensureE2eServer();
    api = await playwright.request.newContext();
    owner = await e2eLogin(api, E2E_OWNER_CREDENTIALS);

    const suffix = `${Date.now()}`.slice(-10);
    const rubberType = await e2eApiCall<{ id: number | string }>(
      api,
      owner,
      "POST",
      "/rubber-types",
      {
        code: `VK${suffix}`,
        name_en: `RSS1 ${suffix}`,
        name_my: `RSS1 ${suffix}`,
        sort_order: 0,
      },
    );
    const seller = await e2eApiCall<{ id: number | string }>(
      api,
      owner,
      "POST",
      "/sellers",
      { name: `VK Seller ${suffix}`, phone: "0910000001" },
    );
    const buyer = await e2eApiCall<{ id: number | string }>(
      api,
      owner,
      "POST",
      "/buyers",
      {
        name: `VK Buyer ${suffix}`,
        company_name: `VK Co ${suffix}`,
        phone: "0910000002",
      },
    );

    // Two items of the SAME rubber type with different prices/weights.
    const purchase = await e2eApiCall<CreatedPurchase>(
      api,
      owner,
      "POST",
      "/purchases",
      {
        seller_id: seller.id,
        purchase_date: yangonDate(),
        note: `VK purchase ${suffix}`,
        items: [
          { rubber_type_id: rubberType.id, weight_in_lb: "5.00", price_per_lb: 4500 },
          { rubber_type_id: rubberType.id, weight_in_lb: "3.00", price_per_lb: 4600 },
        ],
      },
    );
    purchaseId = purchase.id;

    const stock = await e2eApiCall<Paginated<Lot>>(
      api,
      owner,
      "GET",
      `/stock/lots?q=${encodeURIComponent(purchase.voucher_no)}&per_page=100`,
    );
    const lots = stock.items.filter(
      (item) => item.voucher_no === purchase.voucher_no,
    );

    if (lots.length < 2) {
      throw new Error(
        `Expected two lots for ${purchase.voucher_no}, got ${lots.length}.`,
      );
    }

    // A sale with two lots of the SAME rubber type.
    const sale = await e2eApiCall<CreatedSale>(api, owner, "POST", "/sales", {
      buyer_id: buyer.id,
      sale_date: yangonDate(),
      mode: "manual",
      note: `VK sale ${suffix}`,
      lines: [
        {
          purchase_item_id: lots[0].id,
          weight_out_lb: "5.00",
          weight_sold_lb: "4.50",
          sell_price_per_lb: 5000,
        },
        {
          purchase_item_id: lots[1].id,
          weight_out_lb: "3.00",
          weight_sold_lb: "2.50",
          sell_price_per_lb: 5000,
        },
      ],
    });
    saleId = sale.id;
  });

  test.afterAll(async () => {
    await api?.dispose();
    stopE2eServer();
  });

  for (const locale of ["en", "my"] as const) {
    test(`purchase voucher renders both same-type rows (${locale})`, async ({
      context,
      page,
    }) => {
      const sameKey: string[] = [];
      page.on("console", (message) => {
        if (message.text().includes("same key")) sameKey.push(message.text());
      });

      await signInVoucher(context, page, owner, locale);
      await page.goto(`/purchases/${purchaseId}/print`);

      const article = page.locator("article.print-area");

      // Screen layout: both item rows are present (distinct price per row).
      await expect(
        article.getByRole("row").filter({ hasText: "4,500 Ks" }),
      ).toBeVisible();
      await expect(
        article.getByRole("row").filter({ hasText: "4,600 Ks" }),
      ).toBeVisible();
      await expect(
        article.getByRole("cell", {
          name: `${PURCHASE_TOTAL.toLocaleString("en-US")} Ks`,
          exact: true,
        }),
      ).toBeVisible();

      expect(sameKey).toEqual([]);
    });

    test(`sale voucher renders both same-type lots (${locale})`, async ({
      context,
      page,
    }) => {
      const sameKey: string[] = [];
      page.on("console", (message) => {
        if (message.text().includes("same key")) sameKey.push(message.text());
      });

      await signInVoucher(context, page, owner, locale);
      await page.goto(`/sales/${saleId}/print`);

      const article = page.locator("article.print-area");

      // Screen layout: both line rows are present (distinct revenue per row).
      await expect(
        article.getByRole("row").filter({ hasText: "22,500 Ks" }),
      ).toBeVisible();
      await expect(
        article.getByRole("row").filter({ hasText: "12,500 Ks" }),
      ).toBeVisible();
      await expect(
        article.getByRole("cell", {
          name: `${SALE_REVENUE.toLocaleString("en-US")} Ks`,
          exact: true,
        }),
      ).toBeVisible();

      expect(sameKey).toEqual([]);
    });
  }
});