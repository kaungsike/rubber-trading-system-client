import { spawnSync } from "node:child_process";
import path from "node:path";

import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { PDFDocument } from "pdf-lib";
// pdf-parse ships no type declarations
// @ts-expect-error pdf-parse has no type declarations
import pdfParse from "pdf-parse";

import type { Session } from "./support/api";
import { yangonDate } from "./support/api";
import { ensureE2eServer, stopE2eServer } from "./support/e2e-server";

const E2E_API_URL = "http://127.0.0.1:8001/api/v1";
const E2E_BASE_URL = "http://localhost:3001";

// The API lives beside the client; `php artisan e2e:reset --env=e2e` restores
// the fixed e2e dataset this write project mutates.
const API_DIR = path.resolve(__dirname, "../../rubber-trading-system-api");

const E2E_OWNER_CREDENTIALS = {
  email: "e2e-owner@test.local",
  password: "e2e-owner-pass",
};

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;

type Size = "a4" | "receipt";
type Locale = "en" | "my";
type Kind = "purchase" | "sale";

const PAPER_SIZE_LABEL: Record<Locale, string> = {
  en: "Paper size",
  my: "စက္ကူအရွယ်အစား",
};
const RECEIPT_OPTION: Record<Locale, string> = {
  en: "80 mm receipt",
  my: "၈၀ မီလီမီတာ ပြေစာ",
};
// The table header text. The Myanmar value is the stable prefix of
// "ရာဘာအမျိုးအစား"; pdf text extraction drops some combining marks (NUL), so
// matching is done on whitespace/control-stripped text.
const HEADER_TOKEN: Record<Locale, string> = {
  en: "rubber type",
  my: "ရာဘာအမျိ",
};
const COST_PROFIT_TOKENS: Record<Locale, string[]> = {
  en: ["cost", "profit"],
  my: ["ကုန်ကျ", "အမြတ်"],
};

test.setTimeout(180_000);

function resetE2eDatabase(): void {
  const result = spawnSync("php", ["artisan", "e2e:reset", "--env=e2e"], {
    cwd: API_DIR,
    encoding: "utf8",
    shell: process.platform === "win32",
  });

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
  pathName: string,
  data?: unknown,
): Promise<T> {
  const response = await api.fetch(`${E2E_API_URL}${pathName}`, {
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
      `API ${method} ${pathName} failed (${response.status()}): ` +
        `${errors?.error_code ?? payload?.message ?? text}`,
    );
  }

  if (!payload) {
    throw new Error(`API ${method} ${pathName} returned an empty response.`);
  }

  return payload.data;
}

function paymentInput(amount: number) {
  return {
    payment_date: yangonDate(),
    amount,
    method: "cash" as const,
    reference: null,
    note: null,
  };
}

async function signInVoucher(
  context: BrowserContext,
  page: Page,
  session: Session,
  locale: Locale,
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

async function openPrintPage(
  page: Page,
  url: string,
  size: Size,
  locale: Locale,
) {
  await page.goto(url);
  await expect(page.locator("article.print-area")).toBeVisible();

  if (size === "receipt") {
    await page.getByRole("combobox", { name: PAPER_SIZE_LABEL[locale] }).click();
    await page.getByRole("option", { name: RECEIPT_OPTION[locale] }).click();
    await expect(page.locator("article.print-area")).toHaveClass(/max-w-\[80mm\]/);
  }

  // print media must be active for the @page rules to take effect in page.pdf().
  await page.emulateMedia({ media: "print" });

  await page.waitForFunction(
    (sz: string) => document.body.classList.contains(`print-page-${sz}`),
    size,
  );
}

async function pdfPageSizes(buffer: Buffer) {
  const doc = await PDFDocument.load(buffer);
  return doc.getPages().map((page) => page.getSize());
}

async function pdfPagesText(buffer: Buffer): Promise<string[]> {
  const doc = await PDFDocument.load(buffer);
  const count = doc.getPageCount();
  const texts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const single = await PDFDocument.create();
    const [page] = await single.copyPages(doc, [i]);
    single.addPage(page);
    const singleBuf = Buffer.from(await single.save());
    const data = await pdfParse(singleBuf);
    texts.push(data.text as string);
  }
  return texts;
}

const kyats = (value: number) =>
  `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value)} Ks`;
const lb = (value: number) => `${value.toFixed(2)} lb`;

// PDF text extraction inserts line breaks and, for the Myanmar font, NUL
// glyphs where combining marks are dropped. Strip whitespace and control
// characters so row/header matching is stable.
const normalize = (value: string) =>
  value.replace(/[\s\u0000-\u001f]+/g, "").toLowerCase();

type PurchaseItemMeta = {
  name: string;
  weight: number;
  price: number;
  amount: number;
};

type SaleLineMeta = {
  name: string;
  out: number;
  sold: number;
  shrink: number;
  price: number;
  revenue: number;
};

type PurchaseFixture = {
  id: number | string;
  voucherNo: string;
  items: PurchaseItemMeta[];
  totalWeight: number;
  totalAmount: number;
};

type SaleFixture = {
  id: number | string;
  voucherNo: string;
  lines: SaleLineMeta[];
  totalOut: number;
  totalSold: number;
  totalShrink: number;
  totalRevenue: number;
};

type Lot = { id: number | string; voucher_no: string | null };

async function createPurchase(
  api: APIRequestContext,
  owner: Session,
  rubberType: { id: number | string; name: string },
  seller: { id: number | string },
  {
    itemCount,
    paymentCount,
  }: { itemCount: number; paymentCount: number },
): Promise<PurchaseFixture> {
  const items = Array.from({ length: itemCount }, (_, i) => ({
    rubber_type_id: rubberType.id,
    weight_in_lb: "5.00",
    price_per_lb: 4500 + i * 100,
  }));

  const purchase = await e2eApiCall<{ id: number | string; voucher_no: string }>(
    api,
    owner,
    "POST",
    "/purchases",
    {
      seller_id: seller.id,
      purchase_date: yangonDate(),
      note: "print test",
      items,
      ...(paymentCount > 0
        ? { initial_payment: paymentInput(10_000) }
        : {}),
    },
  );

  for (let i = 1; i < paymentCount; i += 1) {
    await e2eApiCall(
      api,
      owner,
      "POST",
      `/purchases/${purchase.id}/payments`,
      paymentInput(5_000),
    );
  }

  const metas: PurchaseItemMeta[] = items.map((item) => ({
    name: rubberType.name,
    weight: 5,
    price: item.price_per_lb,
    amount: 5 * item.price_per_lb,
  }));

  return {
    id: purchase.id,
    voucherNo: purchase.voucher_no,
    items: metas,
    totalWeight: itemCount * 5,
    totalAmount: metas.reduce((sum, item) => sum + item.amount, 0),
  };
}

async function getLots(
  api: APIRequestContext,
  owner: Session,
  voucherNo: string,
): Promise<Lot[]> {
  const stock = await e2eApiCall<{ items: Lot[] }>(
    api,
    owner,
    "GET",
    `/stock/lots?q=${encodeURIComponent(voucherNo)}&per_page=100`,
  );

  return stock.items.filter((lot) => lot.voucher_no === voucherNo);
}

async function createSale(
  api: APIRequestContext,
  owner: Session,
  lots: Lot[],
  {
    lineCount,
    paymentCount,
    name,
    suffix,
  }: { lineCount: number; paymentCount: number; name: string; suffix: string },
): Promise<SaleFixture> {
  const buyer = await e2eApiCall<{ id: number | string }>(
    api,
    owner,
    "POST",
    "/buyers",
    {
      name: `PR Buyer ${suffix}`,
      company_name: `Buyer Co ${suffix}`,
      phone: "0910000002",
    },
  );

  const lines = lots.slice(0, lineCount).map((lot, i) => ({
    purchase_item_id: lot.id,
    weight_out_lb: "1.00",
    weight_sold_lb: "0.90",
    sell_price_per_lb: 5_000 + i * 10,
  }));

  const sale = await e2eApiCall<{
    id: number | string;
    voucher_no: string;
  }>(
    api,
    owner,
    "POST",
    "/sales",
    {
      buyer_id: buyer.id,
      sale_date: yangonDate(),
      mode: "manual",
      note: "print test",
      lines,
      ...(paymentCount > 0
        ? { initial_payment: paymentInput(10_000) }
        : {}),
    },
  );

  const metas: SaleLineMeta[] = lines.map((line) => {
    const price = line.sell_price_per_lb;
    return {
      name,
      out: 1,
      sold: 0.9,
      shrink: 0.1,
      price,
      revenue: 0.9 * price,
    };
  });

  return {
    id: sale.id,
    voucherNo: sale.voucher_no,
    lines: metas,
    totalOut: lineCount,
    totalSold: lineCount * 0.9,
    totalShrink: lineCount * 0.1,
    totalRevenue: metas.reduce((sum, line) => sum + line.revenue, 0),
  };
}

function purchaseRowTail(item: PurchaseItemMeta): string {
  return normalize(lb(item.weight) + kyats(item.price) + kyats(item.amount));
}

function saleRowTail(line: SaleLineMeta): string {
  return normalize(
    lb(line.out) +
      lb(line.sold) +
      lb(line.shrink) +
      kyats(line.price) +
      kyats(line.revenue),
  );
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  return haystack.split(needle).length - 1;
}

test.describe("voucher print includes line items", () => {
  let api: APIRequestContext;
  let owner: Session;
  let typicalPurchase: PurchaseFixture;
  let typicalSale: SaleFixture;
  let longSale25: SaleFixture;
  let longSale: SaleFixture;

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
        code: `PR${suffix}`,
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
      { name: `PR Seller ${suffix}`, phone: "0910000001" },
    );
    const rubber = { id: rubberType.id, name: `RSS1 ${suffix}` };

    typicalPurchase = await createPurchase(api, owner, rubber, seller, {
      itemCount: 3,
      paymentCount: 2,
    });
    const typicalLots = await getLots(api, owner, typicalPurchase.voucherNo);
    typicalSale = await createSale(api, owner, typicalLots, {
      lineCount: 3,
      paymentCount: 2,
      name: rubber.name,
      suffix: `B${suffix}`,
    });

    // A 25-line sale with two payments is multi-page on A4: each lot-reference
    // cell wraps to two lines and the payments table pushes the last rows onto
    // a second page.
    const purchase25 = await createPurchase(api, owner, rubber, seller, {
      itemCount: 25,
      paymentCount: 1,
    });
    const lots25 = await getLots(api, owner, purchase25.voucherNo);
    longSale25 = await createSale(api, owner, lots25, {
      lineCount: 25,
      paymentCount: 2,
      name: rubber.name,
      suffix: `C${suffix}`,
    });

    // A 60-line sale needs 60 lots; a single purchase caps at 50 items, so use
    // two 30-item purchases (same rubber type, so no subtotal section).
    const purchaseA = await createPurchase(api, owner, rubber, seller, {
      itemCount: 30,
      paymentCount: 0,
    });
    const purchaseB = await createPurchase(api, owner, rubber, seller, {
      itemCount: 30,
      paymentCount: 0,
    });
    const lotsA = await getLots(api, owner, purchaseA.voucherNo);
    const lotsB = await getLots(api, owner, purchaseB.voucherNo);
    longSale = await createSale(api, owner, [...lotsA, ...lotsB], {
      lineCount: 60,
      paymentCount: 1,
      name: rubber.name,
      suffix: `F${suffix}`,
    });
  });

  test.afterAll(async () => {
    await api?.dispose();
    stopE2eServer();
  });

  for (const kind of ["purchase", "sale"] as Kind[]) {
    for (const size of ["a4", "receipt"] as Size[]) {
      for (const locale of ["en", "my"] as Locale[]) {
        test(`${kind} ${size} ${locale}: typical voucher is 1 page with every item row`, async ({
          page,
        }) => {
          const fixture =
            kind === "purchase"
              ? { id: typicalPurchase.id, items: typicalPurchase.items }
              : { id: typicalSale.id, items: typicalSale.lines };
          const url =
            kind === "purchase"
              ? `/purchases/${fixture.id}/print`
              : `/sales/${fixture.id}/print`;

          await signInVoucher(page.context(), page, owner, locale);
          await openPrintPage(page, url, size, locale);

          const buffer = await page.pdf({
            printBackground: true,
            preferCSSPageSize: true,
          });
          const sizes = await pdfPageSizes(buffer);
          const pageTexts = await pdfPagesText(buffer);
          const full = normalize(pageTexts.join(""));

          // A typical voucher (3 items, 2 payments) must fit on exactly 1 page.
          expect(sizes.length).toBe(1);

          for (const size_ of sizes) {
            if (size === "a4") {
              expect(size_.width).toBeCloseTo(A4_WIDTH_PT, 0);
              expect(size_.height).toBeCloseTo(A4_HEIGHT_PT, 0);
            } else {
              // 80mm receipt = ~226.77pt width.
              expect(size_.width).toBeGreaterThan(220);
              expect(size_.width).toBeLessThan(235);
            }
          }

          // Every item row (name + weights + price + amount) is present.
          for (const item of fixture.items) {
            const name = normalize(item.name);
            const tail =
              kind === "purchase"
                ? purchaseRowTail(item as PurchaseItemMeta)
                : saleRowTail(item as SaleLineMeta);
            expect(full).toContain(name);
            expect(full).toContain(tail);
          }

          // The table total row is printed exactly once.
          const totalTail =
            kind === "purchase"
              ? normalize(
                  lb(typicalPurchase.totalWeight) +
                    kyats(typicalPurchase.totalAmount),
                )
              : normalize(
                  lb(typicalSale.totalOut) +
                    lb(typicalSale.totalSold) +
                    lb(typicalSale.totalShrink) +
                    kyats(typicalSale.totalRevenue),
                );
          expect(countOccurrences(full, totalTail)).toBe(1);

          // Sale vouchers must never expose cost or profit.
          if (kind === "sale") {
            for (const token of COST_PROFIT_TOKENS[locale]) {
              expect(full.includes(token)).toBe(false);
            }
          }
        });
      }
    }
  }

  for (const kind of ["purchase", "sale"] as Kind[]) {
    test(`${kind} print button calls window.print and sets/restores the title`, async ({
      page,
    }) => {
      await page.addInitScript(() => {
        const state = window as unknown as { __printCalls: number };
        state.__printCalls = 0;
        window.print = () => {
          state.__printCalls += 1;
        };
      });

      const voucherNo =
        kind === "purchase" ? typicalPurchase.voucherNo : typicalSale.voucherNo;
      const url =
        kind === "purchase"
          ? `/purchases/${typicalPurchase.id}/print`
          : `/sales/${typicalSale.id}/print`;

      await signInVoucher(page.context(), page, owner, "en");
      await page.goto(url);
      await expect(page.locator("article.print-area")).toBeVisible();

      const previousTitle = await page.title();

      await page.getByRole("button", { name: "Print / Save as PDF" }).click();

      expect(
        await page.evaluate(
          () => (window as unknown as { __printCalls: number }).__printCalls,
        ),
      ).toBe(1);
      expect(await page.title()).toBe(`voucher-${voucherNo}-en-a4`);

      await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
      expect(await page.title()).toBe(previousTitle);
    });
  }

  test("25-line sale A4 en: multi-page with header repeated on every page", async ({
    page,
  }) => {
    await signInVoucher(page.context(), page, owner, "en");
    await openPrintPage(page, `/sales/${longSale25.id}/print`, "a4", "en");

    const buffer = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    });
    const sizes = await pdfPageSizes(buffer);
    const pageTexts = await pdfPagesText(buffer);

    expect(sizes.length).toBeGreaterThan(1);
    for (const size of sizes) {
      expect(size.width).toBeCloseTo(A4_WIDTH_PT, 0);
    }

    const header = normalize(HEADER_TOKEN.en);
    const name = normalize(longSale25.lines[0].name);
    const pagesWithRows = pageTexts.filter((t) => normalize(t).includes(name));
    expect(pagesWithRows.length).toBeGreaterThan(1);
    for (const text of pagesWithRows) {
      expect(countOccurrences(normalize(text), header)).toBe(1);
    }

    // No row is split across pages: each row's tail is contiguous on one page.
    for (const line of longSale25.lines) {
      const tail = saleRowTail(line);
      const pages = pageTexts.filter((t) => normalize(t).includes(tail));
      expect(pages.length).toBe(1);
    }

    const full = normalize(pageTexts.join(""));
    const totalTail = normalize(
      lb(longSale25.totalOut) +
        lb(longSale25.totalSold) +
        lb(longSale25.totalShrink) +
        kyats(longSale25.totalRevenue),
    );
    expect(countOccurrences(full, totalTail)).toBe(1);
  });

  for (const locale of ["en", "my"] as Locale[]) {
    test(`60-line sale A4 ${locale}: multi-page with header repeated on every page`, async ({
      page,
    }) => {
      await signInVoucher(page.context(), page, owner, locale);
      await openPrintPage(page, `/sales/${longSale.id}/print`, "a4", locale);

      const buffer = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
      });
      const sizes = await pdfPageSizes(buffer);
      const pageTexts = await pdfPagesText(buffer);

      expect(sizes.length).toBeGreaterThan(1);
      for (const size of sizes) {
        expect(size.width).toBeCloseTo(A4_WIDTH_PT, 0);
      }

      const header = normalize(HEADER_TOKEN[locale]);
      const name = normalize(longSale.lines[0].name);
      const pagesWithRows = pageTexts.filter((t) => normalize(t).includes(name));
      expect(pagesWithRows.length).toBeGreaterThan(1);
      for (const text of pagesWithRows) {
        expect(countOccurrences(normalize(text), header)).toBe(1);
      }

      for (const line of longSale.lines) {
        const tail = saleRowTail(line);
        const pages = pageTexts.filter((t) => normalize(t).includes(tail));
        expect(pages.length).toBe(1);
      }

      const full = normalize(pageTexts.join(""));
      const totalTail = normalize(
        lb(longSale.totalOut) +
          lb(longSale.totalSold) +
          lb(longSale.totalShrink) +
          kyats(longSale.totalRevenue),
      );
      expect(countOccurrences(full, totalTail)).toBe(1);

      for (const token of COST_PROFIT_TOKENS[locale]) {
        expect(full.includes(token)).toBe(false);
      }
    });
  }

  test("60-line sale receipt en: multi-page, ~226pt wide, header on every page", async ({
    page,
  }) => {
    await signInVoucher(page.context(), page, owner, "en");
    await openPrintPage(page, `/sales/${longSale.id}/print`, "receipt", "en");

    const buffer = await page.pdf({
      printBackground: true,
      preferCSSPageSize: true,
    });
    const sizes = await pdfPageSizes(buffer);
    const pageTexts = await pdfPagesText(buffer);

    expect(sizes.length).toBeGreaterThan(1);
    for (const size of sizes) {
      expect(size.width).toBeGreaterThan(220);
      expect(size.width).toBeLessThan(235);
    }

    const header = normalize(HEADER_TOKEN.en);
    const name = normalize(longSale.lines[0].name);
    const pagesWithRows = pageTexts.filter((t) => normalize(t).includes(name));
    expect(pagesWithRows.length).toBeGreaterThan(1);
    for (const text of pagesWithRows) {
      expect(countOccurrences(normalize(text), header)).toBe(1);
    }

    const full = normalize(pageTexts.join(""));
    for (const token of COST_PROFIT_TOKENS.en) {
      expect(full.includes(token)).toBe(false);
    }
  });
});