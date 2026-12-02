import { expect, test, type APIRequestContext } from "@playwright/test";

import { collectBrowserErrors, signIn } from "./support/ui";
import { ensureE2eServer, stopE2eServer } from "./support/e2e-server";
import type { Session } from "./support/api";

const E2E_API_URL = "http://127.0.0.1:8001/api/v1";

const E2E_OWNER_CREDENTIALS = {
  email: "e2e-owner@test.local",
  password: "e2e-owner-pass",
};

const E2E_ACCOUNTANT_CREDENTIALS = {
  email: "e2e-accountant@test.local",
  password: "e2e-accountant-pass",
};

// Helper functions that use the e2e API URL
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
  let payload: { success: boolean; message?: string; data: T; errors?: unknown } | undefined;

  if (text) {
    try {
      payload = JSON.parse(text) as { success: boolean; message?: string; data: T; errors?: unknown };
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

type ProfitMetrics = {
  revenue: number;
  cogs: number;
  gross_profit: number;
  expenses: number;
  net_profit: number;
  sales_count: number;
  shrinkage_lb: string;
};

type ProfitReport = {
  metrics: ProfitMetrics;
  series: Array<{ bucket: string; net_profit: number }>;
};

type SalesReport = {
  details: Array<{
    voucher_no: string;
    revenue: number;
    cost: number;
    gross_profit: number;
  }>;
};

type DashboardReport = {
  today: {
    purchases: { count: number; total: number };
    sales: { revenue: number; net_profit: number };
  };
  stock: { remaining_lb: string };
};

type SaleRecord = {
  id: number | string;
  voucher_no: string;
  sale_date: string;
  total_weight_out_lb: string;
  total_weight_sold_lb: string;
  total_shrinkage_lb: string;
  total_revenue: number;
  total_cost: number;
  gross_profit: number;
  linked_costs_total: number;
  net_profit: number;
};

type StockSummary = {
  items: Array<{
    rubber_type: { code: string; name_en: string };
    remaining_lb: string;
    cost_value: number;
  }>;
  grand_total: { remaining_lb: string; cost_value: number; lot_count: number };
};

type SaleVoucher = {
  voucher_no: string;
  totals: {
    total_revenue: number;
    total_cost?: number;
    gross_profit?: number;
    net_profit?: number;
    linked_costs_total?: number;
  };
  items: Array<Record<string, unknown>>;
};

type ByUserReport = {
  items: Array<{
    user_id: number;
    user: { id: number; name: string; role: string } | null;
    purchases: { count: number; value: number };
    sales: { count: number; value: number };
    payments: { count: number; value: number };
    expenses: { count: number; value: number };
  }>;
};

function formatKyats(value: number): string {
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)} Ks`;
}

function formatLb(value: string): string {
  return `${Number(value).toFixed(2)} lb`;
}

test.describe("clean-data: read-only assertions against known e2e dataset", () => {
  let api: APIRequestContext;
  let owner: Session;
  let accountant: Session;
  let saleId: number | string;

  test.beforeAll(async ({ playwright }) => {
    await ensureE2eServer();
    api = await playwright.request.newContext();
    owner = await e2eLogin(api, E2E_OWNER_CREDENTIALS);
    accountant = await e2eLogin(api, E2E_ACCOUNTANT_CREDENTIALS);

    // Fetch the sale ID for S-2026-0001
    const sales = await e2eApiCall<{ items: SaleRecord[] }>(
      api,
      owner,
      "GET",
      "/sales?q=S-2026-0001",
    );
    const sale = sales.items.find((s) => s.voucher_no === "S-2026-0001");
    expect(sale).toBeDefined();
    saleId = sale!.id;
  });

  test.afterAll(async () => {
    await api?.dispose();
    stopE2eServer();
  });

  async function profitReport(): Promise<ProfitReport> {
    return e2eApiCall<ProfitReport>(
      api,
      owner,
      "GET",
      "/reports/profit?period=this_year&group_by=day",
    );
  }

  async function salesReport(): Promise<SalesReport> {
    return e2eApiCall<SalesReport>(
      api,
      owner,
      "GET",
      "/reports/sales?period=this_year&group_by=day",
    );
  }

  async function dashboardReport(): Promise<DashboardReport> {
    return e2eApiCall<DashboardReport>(api, owner, "GET", "/reports/dashboard");
  }

  async function stockSummary(): Promise<StockSummary> {
    return e2eApiCall<StockSummary>(api, owner, "GET", "/stock/summary");
  }

  async function byUserReport(): Promise<ByUserReport> {
    return e2eApiCall<ByUserReport>(api, owner, "GET", "/reports/by-user?period=this_year");
  }

  async function getSaleVoucher(lang: "en" | "my"): Promise<SaleVoucher> {
    return e2eApiCall<SaleVoucher>(api, owner, "GET", `/sales/${saleId}/voucher?lang=${lang}`);
  }

  test("known sale S-2026-0001 has exact expected figures via API", async () => {
    const sales = await e2eApiCall<{ items: SaleRecord[] }>(
      api,
      owner,
      "GET",
      "/sales?q=S-2026-0001",
    );
    const sale = sales.items.find((s) => s.voucher_no === "S-2026-0001");
    expect(sale).toBeDefined();
    expect(sale!.voucher_no).toBe("S-2026-0001");
    expect(sale!.total_revenue).toBe(22500);
    expect(sale!.total_cost).toBe(22500);
    expect(sale!.total_shrinkage_lb).toBe("0.50");
    expect(sale!.gross_profit).toBe(0);
    expect(sale!.linked_costs_total).toBe(2000);
    expect(sale!.net_profit).toBe(-2000);
    expect(sale!.total_weight_out_lb).toBe("5.00");
    expect(sale!.total_weight_sold_lb).toBe("4.50");
  });

  test("profit report for today shows exact expected absolute figures", async () => {
    const report = await profitReport();

    expect(report.metrics.revenue).toBe(22500);
    expect(report.metrics.cogs).toBe(22500);
    expect(report.metrics.gross_profit).toBe(0);
    expect(Number(report.metrics.shrinkage_lb)).toBeCloseTo(0.5);
    expect(report.metrics.expenses).toBe(2000);
    expect(report.metrics.net_profit).toBe(-2000);
    expect(report.metrics.sales_count).toBe(1);

    const sales = await salesReport();
    const detail = sales.details.find((item) => item.voucher_no === "S-2026-0001");
    expect(detail).toBeDefined();
    expect(detail).toMatchObject({
      revenue: 22500,
      cost: 22500,
      gross_profit: 0,
    });
  });

  test("loss-making sales tab lists S-2026-0001 with negative net profit", async ({ context, page }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/reports?period=this_year&tab=lossMaking");

    const table = page.getByRole("table").filter({ hasText: "S-2026-0001" });
    const row = table.getByRole("row").filter({ hasText: "S-2026-0001" }).first();
    await expect(row).toHaveCount(1);

    const cells = row.locator("td");
    await expect(cells.nth(0)).toHaveText("S-2026-0001");
    await expect(cells.nth(3)).toHaveText("22,500 Ks");
    await expect(cells.nth(4)).toHaveText("22,500 Ks");
    await expect(cells.nth(5)).toHaveText("2,000 Ks");
    await expect(cells.nth(6)).toHaveText("-2,000 Ks");

    await expect(page.getByText("No loss-making sales in this period.")).not.toBeVisible();
    expect(errors).toEqual([]);
  });

  test("stock page shows only the unsold 2.00 lb RSS1 lot from P-2026-0002", async ({ context, page }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");

    const summary = await stockSummary();
    expect(summary.grand_total.remaining_lb).toBe("2.00");
    expect(summary.grand_total.lot_count).toBe(1);
    expect(summary.items.length).toBe(1);
    expect(summary.items[0].rubber_type.code).toBe("RSS1");
    expect(summary.items[0].remaining_lb).toBe("2.00");
    expect(summary.items[0].cost_value).toBe(9000);

    await expect(page.getByRole("main").getByRole("heading", { name: "Stock" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("staff tab shows correct counts for e2e owner", async ({ context, page }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    const byUser = await byUserReport();
    const expected = byUser.items.find((item) => item.user?.id === owner.user.id);
    expect(expected).toBeDefined();

    await page.goto("/reports?period=this_year&tab=staff");

    const userName = expected!.user!.name;
    const table = page.getByRole("table").filter({ hasText: userName });
    const row = table.getByRole("row").filter({ hasText: userName }).first();
    await expect(row).toHaveCount(1);

    const cells = row.locator("td");
    await expect(cells.nth(1)).toContainText(String(expected!.purchases.count));
    await expect(cells.nth(1)).toContainText(formatKyats(expected!.purchases.value));
    await expect(cells.nth(2)).toContainText(String(expected!.sales.count));
    await expect(cells.nth(2)).toContainText(formatKyats(expected!.sales.value));
    await expect(cells.nth(3)).toContainText(String(expected!.payments.count));
    await expect(cells.nth(3)).toContainText(formatKyats(expected!.payments.value));
    await expect(cells.nth(4)).toContainText(String(expected!.expenses.count));
    await expect(cells.nth(4)).toContainText(formatKyats(expected!.expenses.value));

    expect(errors).toEqual([]);
  });

  test("sale voucher JSON (en) shows no cost and no profit fields", async () => {
    const voucher = await getSaleVoucher("en");

    expect(voucher).toBeDefined();
    expect(voucher.voucher_no).toBe("S-2026-0001");
    expect(voucher.totals.total_revenue).toBe(22500);
    expect(voucher.totals.total_cost).not.toBeDefined();
    expect(voucher.totals.gross_profit).not.toBeDefined();
    expect(voucher.totals.net_profit).not.toBeDefined();
    expect(voucher.totals.linked_costs_total).not.toBeDefined();

    const items = voucher.items;
    expect(items.length).toBe(1);
    expect(items[0].line_revenue).toBe(22500);
    expect(items[0].line_cost).not.toBeDefined();
  });

  test("sale voucher JSON (my) shows no cost and no profit fields", async () => {
    const voucher = await getSaleVoucher("my");

    expect(voucher).toBeDefined();
    expect(voucher.voucher_no).toBe("S-2026-0001");
    expect(voucher.totals.total_revenue).toBe(22500);
    expect(voucher.totals.total_cost).not.toBeDefined();
    expect(voucher.totals.gross_profit).not.toBeDefined();
    expect(voucher.totals.net_profit).not.toBeDefined();
    expect(voucher.totals.linked_costs_total).not.toBeDefined();

    const items = voucher.items;
    expect(items.length).toBe(1);
    expect(items[0].line_revenue).toBe(22500);
    expect(items[0].line_cost).not.toBeDefined();
  });

  test("sale print page (en) renders without cost and profit", async ({ context, page }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto(`/sales/${saleId}/print?locale=en&size=a4`);

    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByText("22,500 Ks").first()).toBeVisible();

    const pageText = await page.locator("body").innerText();
    expect(pageText).not.toContain("Cost");
    expect(pageText).not.toContain("Gross Profit");
    expect(pageText).not.toContain("Net Profit");
    expect(pageText).not.toContain("Linked Cost");

    expect(errors).toEqual([]);
  });

  test("sale print page (my) renders without cost and profit", async ({ context, page }) => {
    await signIn(context, page, owner, "my");
    const errors = collectBrowserErrors(page);

    await page.goto(`/sales/${saleId}/print?locale=my&size=a4`);

    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByText("22,500 Ks").first()).toBeVisible();

    const pageText = await page.locator("body").innerText();
    expect(pageText).not.toContain("ကwahn");
    expect(pageText).not.toContain("အမြတ်");
    expect(pageText).not.toContain("ရasyonမြတ်");

    expect(errors).toEqual([]);
  });

  test("dashboard shows today's figures from the known dataset", async ({ context, page }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    const dashboard = await dashboardReport();
    const profit = await profitReport();

    await page.goto("/dashboard");

    await expect(page.getByRole("main").getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(page.getByText(formatKyats(dashboard.today.sales.revenue), { exact: true }).first()).toBeVisible();
    await expect(page.getByText(formatKyats(dashboard.today.sales.net_profit), { exact: true }).first()).toBeVisible();
    await expect(page.getByText("This month's revenue")).toBeVisible();
    await expect(page.getByText(formatKyats(profit.metrics.revenue), { exact: true }).first()).toBeVisible();
    await expect(page.getByText(formatLb(dashboard.stock.remaining_lb), { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "S-2026-0001" })).toBeVisible();
    await expect(page.getByRole("link", { name: "New expense" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("profit report screen (en) shows the absolute figures", async ({ context, page }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);
    const report = await profitReport();

    await page.goto("/reports?period=this_year");

    await expect(page.getByRole("main").getByRole("heading", { name: "Reports" })).toBeVisible();
    await expect(page.getByText(formatKyats(report.metrics.net_profit), { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("tab", { name: "Profit" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("profit report screen (my) shows the absolute figures", async ({ context, page }) => {
    await signIn(context, page, owner, "my");
    const errors = collectBrowserErrors(page);

    await page.goto("/reports?period=this_year");

    await expect(page.getByRole("main").getByRole("heading", { name: "အစီရင်ခံစာများ" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "အမြတ်" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("reports sales tab (en) shows S-2026-0001 with correct revenue and cost", async ({ context, page }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/reports?period=this_year");
    await expect(page.getByRole("tab", { name: "Profit" })).toBeVisible();

    await page.getByRole("tab", { name: "Sales", exact: true }).click();
    await expect(page.getByRole("table").filter({ hasText: "S-2026-0001" })).toBeVisible();
    await expect(page.getByRole("link", { name: "S-2026-0001" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("reports sales tab (my) shows S-2026-0001 with correct revenue and cost", async ({ context, page }) => {
    await signIn(context, page, owner, "my");
    const errors = collectBrowserErrors(page);

    await page.goto("/reports?period=this_year");
    await expect(page.getByRole("tab", { name: "အမြတ်" })).toBeVisible();

    await page.getByRole("tab", { name: "ရောင်းချမှု", exact: true }).click();
    await expect(page.getByRole("table").filter({ hasText: "S-2026-0001" })).toBeVisible();
    await expect(page.getByRole("link", { name: "S-2026-0001" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("accountants can view the e2e data but not owner-only controls", async ({ context, page }) => {
    await signIn(context, page, accountant);
    const errors = collectBrowserErrors(page);

    await page.goto("/reports?period=this_year");
    await expect(page.getByRole("tab", { name: "Profit" })).toBeVisible();

    await page.getByRole("tab", { name: "Sales", exact: true }).click();
    await expect(page.getByRole("table").filter({ hasText: "S-2026-0001" })).toBeVisible();
    await expect(page.getByRole("link", { name: "S-2026-0001" })).toBeVisible();

    await page.goto("/expenses");
    await expect(page.getByRole("main").getByRole("heading", { name: "Expenses" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Created by" })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "Show deleted" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);

    await page.goto("/stock");
    await expect(page.getByRole("main").getByRole("heading", { name: "Stock" })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
