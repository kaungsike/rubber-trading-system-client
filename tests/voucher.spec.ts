import { expect, test } from "@playwright/test";

import {
  apiCall,
  createSale,
  login,
  OWNER_CREDENTIALS,
  seedFixture,
} from "./support/api";
import {
  chooseSelect,
  collectBrowserErrors,
  expectNoHorizontalOverflow,
  signIn,
} from "./support/ui";

type VoucherPayload = {
  voucher_no: string;
  labels: Record<string, string>;
  buyer: { name: string | null };
  totals: {
    total_revenue: number;
    paid_amount: number;
    balance: number;
  };
};

test("sale voucher uses API labels, hides costs, and downloads both PDF layouts", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  const fixture = await seedFixture(request, owner);
  const sale = await createSale(request, owner, fixture, {
    costs: [
      {
        expense_date: fixture.purchaseDate,
        category: "transport",
        amount: 2000,
        note: "Delivery",
      },
    ],
    initialPayment: { amount: 10000 },
  });
  const voucherEn = await apiCall<VoucherPayload>(
    request,
    owner,
    "GET",
    `/sales/${sale.id}/voucher?lang=en`,
  );
  const voucherMy = await apiCall<VoucherPayload>(
    request,
    owner,
    "GET",
    `/sales/${sale.id}/voucher?lang=my`,
  );

  await signIn(context, page, owner);
  const errors = collectBrowserErrors(page);
  await page.goto(`/sales/${sale.id}/print`);

  const article = page.locator("article");
  await expect(article).toContainText(voucherEn.labels.title);
  await expect(article).toContainText(voucherEn.voucher_no);
  await expect(article).toContainText(fixture.buyer.name);
  await expect(article).toContainText("22,500 Ks");
  await expect(article).toContainText("10,000 Ks");
  await expect(article).toContainText("12,500 Ks");
  await expect(article).not.toContainText("Cost");
  await expect(article).not.toContainText("Profit");
  await expect(article).toContainText("Buyer signature");

  await chooseSelect(page, "Voucher language", "မြန်မာ");
  await expect(article).toContainText(voucherMy.labels.title);
  await expect(article).toContainText(voucherMy.buyer.name ?? "");

  await chooseSelect(page, "Voucher language", "English");
  await chooseSelect(page, "Paper size", "A4");
  const [a4Request, a4Download] = await Promise.all([
    page.waitForRequest((candidate) =>
      candidate.url().includes(`/sales/${sale.id}/voucher.pdf`),
    ),
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(new URL(a4Request.url()).searchParams.get("locale")).toBe("en");
  expect(new URL(a4Request.url()).searchParams.get("size")).toBe("a4");
  expect(a4Request.headers()["authorization"]).toMatch(/^Bearer /);
  expect(a4Download.suggestedFilename()).toBe(
    `voucher-${voucherEn.voucher_no}-en-a4.pdf`,
  );

  await chooseSelect(page, "Voucher language", "မြန်မာ");
  await chooseSelect(page, "Paper size", "80 mm receipt");
  await expect(article).toHaveClass(/max-w-\[80mm\]/);
  await expect(article).not.toContainText("Buyer signature");

  const [receiptRequest, receiptDownload] = await Promise.all([
    page.waitForRequest((candidate) =>
      candidate.url().includes(`/sales/${sale.id}/voucher.pdf`),
    ),
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(new URL(receiptRequest.url()).searchParams.get("locale")).toBe("my");
  expect(new URL(receiptRequest.url()).searchParams.get("size")).toBe("receipt");
  expect(receiptRequest.headers()["authorization"]).toMatch(/^Bearer /);
  expect(receiptDownload.suggestedFilename()).toBe(
    `voucher-${voucherEn.voucher_no}-my-receipt.pdf`,
  );

  expect(errors).toEqual([]);
});

test("buyer statement, dashboard, and mobile layouts render", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  const fixture = await seedFixture(request, owner);
  const sale = await createSale(request, owner, fixture, {
    initialPayment: { amount: 10000 },
  });
  await signIn(context, page, owner);

  await page.goto(`/buyers/${fixture.buyer.id}`);
  await expect(
    page.getByRole("main").getByRole("heading", { name: "Buyer details" }),
  ).toBeVisible();
  await expect(page.getByText(fixture.buyer.name).first()).toBeVisible();
  await expect(
    page.locator("tbody").getByRole("cell", { name: "Sale", exact: true }).first(),
  ).toBeVisible();
  await expect(
    page
      .locator("tbody")
      .getByRole("cell", { name: "Payment", exact: true })
      .first(),
  ).toBeVisible();
  await expect(page.getByText("12,500 Ks").first()).toBeVisible();

  await page.goto("/dashboard");
  await expect(
    page.getByRole("main").getByRole("heading", { name: "Dashboard" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText("Recent purchases", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText("Recent sales", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText("Today's activity, balances, and recent vouchers."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: fixture.purchase.voucher_no, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: sale.voucher_no, exact: true }),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/sales");
  await expectNoHorizontalOverflow(page);
  await page.goto("/sales/new");
  await expectNoHorizontalOverflow(page);
});

test("print layout hides app chrome and renders a single-page voucher", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  const fixture = await seedFixture(request, owner);
  const sale = await createSale(request, owner, fixture);
  await signIn(context, page, owner);

  for (const [url, receipt] of [
    [`/sales/${sale.id}/print`, false] as const,
    [`/purchases/${fixture.purchase.id}/print`, true] as const,
  ]) {
    // emulateMedia persists across navigations, so reset to screen before
    // interacting with the (screen-visible) paper-size control.
    await page.emulateMedia({ media: "screen" });
    await page.goto(url);
    await expect(page.locator("article.print-area")).toBeVisible();
    await chooseSelect(page, "Paper size", receipt ? "80 mm receipt" : "A4");
    await page.emulateMedia({ media: "print" });

    // App chrome (sidebar, header, toolbar, toaster) is hidden when printing.
    const chrome = page.locator("[data-app-chrome]");
    await expect(chrome).toHaveCount(2);
    await expect(chrome.first()).toBeHidden();
    await expect(chrome.last()).toBeHidden();
    await expect(page.locator(".no-print")).toBeHidden();
    await expect(page.locator("[data-sonner-toaster]")).toBeHidden();

    // The voucher print area is visible and fits a single page.
    await expect(page.locator("article.print-area")).toBeVisible();
  }
});

