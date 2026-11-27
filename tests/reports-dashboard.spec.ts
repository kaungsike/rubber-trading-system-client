import fs from "node:fs/promises";
import { format, parseISO } from "date-fns";

import { expect, test, type APIRequestContext } from "@playwright/test";

import {
  ACCOUNTANT_CREDENTIALS,
  OWNER_CREDENTIALS,
  API_URL,
  apiCall,
  createSale,
  login,
  seedFixture,
  yangonDate,
  type Fixture,
  type SaleRecord,
  type Session,
} from "./support/api";
import { chooseSelect, collectBrowserErrors, signIn } from "./support/ui";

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

type ExpenseReport = {
  total: { count: number; amount: number };
};

type ExpenseRecord = {
  id: number;
  amount: number;
  category: string;
};

type DashboardReport = {
  today: {
    sales: {
      revenue: number;
      net_profit: number;
    };
  };
  stock: { remaining_lb: string };
};

function formatKyats(value: number): string {
  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(value)} Ks`;
}

function formatLb(value: string): string {
  return `${Number(value).toFixed(2)} lb`;
}

function formatDate(value: string): string {
  return format(parseISO(value), "dd MMM yyyy");
}

test.describe("reports and dashboard with real API", () => {
  let api: APIRequestContext;
  let owner: Session;
  let accountant: Session;
  let fixture: Fixture;
  let sale: SaleRecord;
  let baseline: ProfitReport;

  test.beforeAll(async ({ playwright }) => {
    api = await playwright.request.newContext();
    owner = await login(api, OWNER_CREDENTIALS);
    accountant = await login(api, ACCOUNTANT_CREDENTIALS);
    baseline = await profitReport();
    fixture = await seedFixture(api, owner, {
      weight: "5.00",
      price: 4500,
    });
    sale = await createSale(api, owner, fixture, {
      weightOut: "5.00",
      weightSold: "4.50",
      sellPrice: 5000,
      costs: [
        {
          expense_date: fixture.purchaseDate,
          category: "transport",
          amount: 2000,
          note: `E2E linked transport ${fixture.suffix}`,
        },
      ],
    });
  });

  test.afterAll(async () => {
    await api?.dispose();
  });

  function profitReport(): Promise<ProfitReport> {
    return apiCall<ProfitReport>(
      api,
      owner,
      "GET",
      "/reports/profit?period=today&group_by=day",
    );
  }

  function expenseReport(): Promise<ExpenseReport> {
    return apiCall<ExpenseReport>(
      api,
      owner,
      "GET",
      "/reports/expenses?period=today&group_by=category",
    );
  }

  function dashboardReport(): Promise<DashboardReport> {
    return apiCall<DashboardReport>(api, owner, "GET", "/reports/dashboard");
  }

  test("the 5 lb to 4.5 lb scenario produces the expected profit figures", async () => {
    const report = await profitReport();

    expect(report.metrics.revenue - baseline.metrics.revenue).toBe(22500);
    expect(report.metrics.cogs - baseline.metrics.cogs).toBe(22500);
    expect(report.metrics.gross_profit - baseline.metrics.gross_profit).toBe(0);
    expect(
      Number(report.metrics.shrinkage_lb) -
        Number(baseline.metrics.shrinkage_lb),
    ).toBeCloseTo(0.5);
    expect(report.metrics.expenses - baseline.metrics.expenses).toBe(2000);
    expect(report.metrics.net_profit - baseline.metrics.net_profit).toBe(-2000);
    expect(report.metrics.sales_count - baseline.metrics.sales_count).toBe(1);

    const sales = await apiCall<SalesReport>(
      api,
      owner,
      "GET",
      "/reports/sales?period=today&group_by=day",
    );
    const detail = sales.details.find(
      (item) => item.voucher_no === sale.voucher_no,
    );

    expect(detail).toBeDefined();
    expect(detail).toMatchObject({
      revenue: 22500,
      cost: 22500,
      gross_profit: 0,
    });
  });

  test("a general expense changes net profit exactly once", async () => {
    const before = await profitReport();
    const beforeBreakdown = await expenseReport();
    const note = `E2E general expense ${fixture.suffix}`;
    const expenseDate = yangonDate();

    await apiCall<ExpenseRecord>(api, owner, "POST", "/expenses", {
      expense_date: expenseDate,
      category: "other",
      amount: 1000,
      note,
    });

    const after = await profitReport();
    const breakdown = await expenseReport();

    expect(after.metrics.net_profit).toBe(before.metrics.net_profit - 1000);
    expect(after.metrics.expenses).toBe(before.metrics.expenses + 1000);
    expect(after.metrics.gross_profit).toBe(before.metrics.gross_profit);
    expect(breakdown.total.amount - beforeBreakdown.total.amount).toBe(1000);
    expect(breakdown.total.count - beforeBreakdown.total.count).toBe(1);
  });

  test("the report screen shows the figures, tabs, and period in the URL", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);
    const report = await profitReport();
    const expenses = await expenseReport();
    await page.goto("/reports?period=today");

    await expect(
      page.getByRole("main").getByRole("heading", { name: "Reports" }),
    ).toBeVisible();
    await expect(
      page.getByText(formatKyats(report.metrics.net_profit), { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: "Profit" })).toBeVisible();

    await page.getByRole("tab", { name: "Sales", exact: true }).click();
    await expect(page.getByRole("link", { name: sale.voucher_no })).toBeVisible();

    await page.getByRole("tab", { name: "Expenses" }).click();
    await expect(
      page.getByText(formatKyats(expenses.total.amount), { exact: true }).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "This week" }).click();
    await expect(page).toHaveURL(/period=this_week/);
    await page.getByRole("button", { name: "Today" }).click();
    await expect(page).toHaveURL(/period=today/);

    expect(errors).toEqual([]);
  });

  test("CSV exports are authenticated, localized, and keep the UTF-8 BOM", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner);
    await page.goto("/reports?period=today");

    async function downloadCsv(language: string): Promise<string> {
      await chooseSelect(page, "CSV language", language);
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: "Export CSV" }).first().click();
      const download = await downloadPromise;
      const path = await download.path();

      expect(path).not.toBeNull();

      return fs.readFile(path!, "utf8");
    }

    const english = await downloadCsv("English");
    expect(english.charCodeAt(0)).toBe(0xfeff);
    expect(english).toContain("Bucket");

    const myanmar = await downloadCsv("Myanmar");
    expect(myanmar.charCodeAt(0)).toBe(0xfeff);
    expect(myanmar).toContain("အချိန်အပိုင်း");
  });

  test("the dashboard shows today's figures and recent voucher links", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);
    const dashboard = await dashboardReport();
    const monthProfit = await apiCall<ProfitReport>(
      api,
      owner,
      "GET",
      "/reports/profit?period=this_month",
    );
    await page.goto("/dashboard");

    await expect(
      page.getByRole("main").getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    await expect(
      page
        .getByText(formatKyats(dashboard.today.sales.revenue), { exact: true })
        .first(),
    ).toBeVisible();
    await expect(page.getByText("This month's revenue")).toBeVisible();
    await expect(
      page
        .getByText(formatKyats(monthProfit.metrics.revenue), { exact: true })
        .first(),
    ).toBeVisible();
    await expect(
      page
        .getByText(formatKyats(dashboard.today.sales.net_profit), { exact: true })
        .first(),
    ).toBeVisible();
    await expect(
      page.getByText(formatLb(dashboard.stock.remaining_lb), { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: sale.voucher_no })).toBeVisible();
    await expect(page.getByRole("link", { name: "New expense" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("switching to Myanmar renders translated reports and dashboard", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner, "my");
    await page.goto("/reports?period=today");

    await expect(
      page.getByRole("main").getByRole("heading", { name: "အစီရင်ခံစာများ" }),
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: "အမြတ်" })).toBeVisible();

    await page.goto("/dashboard");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "ဒက်ရှ်ဘုတ်" }),
    ).toBeVisible();
    await expect(page.getByText("ယနေ့ ရောင်းချမှု")).toBeVisible();
    await expect(page.getByText("ဤလ ဝင်ငွေ")).toBeVisible();
  });

  test("accountants can view reports and expenses but not owner-only controls", async ({
    context,
    page,
  }) => {
    await signIn(context, page, accountant);
    const errors = collectBrowserErrors(page);

    await page.goto("/reports?period=today&tab=sales");
    await expect(page.getByRole("tab", { name: "Sales", exact: true })).toBeVisible();
    await expect(page.getByText("Recent sale details")).toBeVisible();

    await page.goto("/expenses");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Expenses" }),
    ).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Created by" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("combobox", { name: "Show deleted" }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("the expenses list and dialog are usable", async ({ context, page }) => {
    await signIn(context, page, owner);

    const note = `E2E general expense ${fixture.suffix}`;
    const expenseDate = yangonDate();
    await api.post(`${API_URL}/expenses`, {
      headers: {
        Authorization: `Bearer ${owner.token}`,
        "Accept-Language": "en",
      },
      data: {
        expense_date: expenseDate,
        category: "other",
        amount: 1000,
        note,
      },
    });

    await page.goto("/expenses");

    await page.getByRole("textbox", { name: "Search note..." }).fill(note);
    await expect(page.getByText(note, { exact: true }).first()).toBeVisible();
    await expect(page.getByText("1,000 Ks", { exact: true }).first()).toBeVisible();

    await page.getByRole("button", { name: "New expense" }).click();
    await expect(
      page.getByRole("dialog").getByRole("heading", { name: "New expense" }),
    ).toBeVisible();
    await expect(page.getByLabel("Date")).toHaveValue(yangonDate());
  });

  test("duplicate general expenses are rejected with a translated message", async () => {
    const note = `E2E duplicate expense ${fixture.suffix}`;
    const payload = {
      expense_date: yangonDate(),
      category: "other",
      amount: 1500,
      note,
    };

    const first = await api.post(`${API_URL}/expenses`, {
      headers: {
        Authorization: `Bearer ${owner.token}`,
        "Accept-Language": "en",
      },
      data: payload,
    });
    expect(first.status()).toBe(201);

    const duplicate = await api.post(`${API_URL}/expenses`, {
      headers: {
        Authorization: `Bearer ${owner.token}`,
        "Accept-Language": "en",
      },
      data: payload,
    });

    expect(duplicate.status()).toBe(422);
    const body = (await duplicate.json()) as { errors?: { amount?: string[] } };
    expect(body.errors?.amount?.join(" ")).toMatch(/duplicate|already/i);
  });

  test("rubber types tab shows profit per rubber type for the worked example", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);
    await page.goto(`/reports?period=today&tab=rubberTypes`);
    await page.getByRole("tab", { name: "Rubber types" }).click();

    const table = page.getByRole("table").filter({ hasText: fixture.rubberType.name_en });
    const row = table.getByRole("row").filter({ hasText: fixture.rubberType.name_en }).first();
    await expect(row).toHaveCount(1);

    const cells = row.locator("td");
    await expect(cells.nth(1)).toHaveText("5.00 lb");   // bought
    await expect(cells.nth(2)).toHaveText("4.50 lb");   // sold
    await expect(cells.nth(3)).toHaveText("5.00 lb");   // weight out
    await expect(cells.nth(4)).toHaveText("0.50 lb");   // shrinkage
    await expect(cells.nth(5)).toHaveText("4,500 Ks");  // avg buy price / lb
    await expect(cells.nth(6)).toHaveText("5,000 Ks");  // avg sell price / lb
    await expect(cells.nth(7)).toHaveText("22,500 Ks"); // revenue
    await expect(cells.nth(8)).toHaveText("22,500 Ks"); // COGS
    await expect(cells.nth(9)).toHaveText("0 Ks");      // gross profit

    await expect(page.getByText("Gross profit per rubber type")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("loss-making sales tab lists the worked-example sale with negative net profit", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);
    await page.goto(`/reports?period=today&tab=lossMaking`);
    await page.getByRole("tab", { name: "Loss-making sales" }).click();

    const buyer = fixture.buyer.company_name ?? fixture.buyer.name;
    const table = page.getByRole("table").filter({ hasText: sale.voucher_no });
    const row = table.getByRole("row").filter({ hasText: sale.voucher_no }).first();
    await expect(row).toHaveCount(1);

    const cells = row.locator("td");
    await expect(cells.nth(0)).toHaveText(sale.voucher_no);
    await expect(cells.nth(1)).toHaveText(formatDate(sale.sale_date));
    await expect(cells.nth(2)).toHaveText(buyer);
    await expect(cells.nth(3)).toHaveText("22,500 Ks");   // revenue
    await expect(cells.nth(4)).toHaveText("22,500 Ks");   // COGS
    await expect(cells.nth(5)).toHaveText("2,000 Ks");    // linked transport cost
    await expect(cells.nth(6)).toHaveText("-2,000 Ks");   // net profit, shown in red

    await expect(page.getByText("No loss-making sales in this period.")).not.toBeVisible();
    expect(errors).toEqual([]);
  });

  test("staff tab shows each user's purchases, sales, payments and expenses", async ({
    context,
    page,
  }) => {
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    const staff = await apiCall<{
      items: Array<{
        user_id: number;
        user: { id: number; name: string; role: string } | null;
        purchases: { count: number; value: number };
        sales: { count: number; value: number };
        payments: { count: number; value: number };
        expenses: { count: number; value: number };
      }>;
    }>(api, owner, "GET", "/reports/by-user?period=today");
    const expected = staff.items.find((item) => item.user?.id === owner.user.id);
    expect(expected).toBeDefined();

    await page.goto(`/reports?period=today&tab=staff`);
    await page.getByRole("tab", { name: "Staff" }).click();

    const userName = expected!.user!.name;
    const table = page.getByRole("table").filter({ hasText: userName });
    const row = table.getByRole("row").filter({ hasText: userName }).first();
    await expect(row).toHaveCount(1);
    await expect(
      row.locator("td").nth(0).locator("span.text-xs"),
    ).toHaveText(expected!.user!.role === "owner" ? "Owner" : "Accountant");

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
});
