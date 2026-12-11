import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { writeFileSync } from "node:fs";

import { PDFDocument } from "pdf-lib";
// pdf-parse ships no type declarations
// @ts-expect-error pdf-parse has no type declarations
import pdfParse from "pdf-parse";

import type { Session } from "./support/api";
import { yangonDate } from "./support/api";
import { resetE2eDatabase } from "./support/e2e-reset";
import { ensureE2eServer, stopE2eServer } from "./support/e2e-server";

const E2E_API_URL = "http://127.0.0.1:8001/api/v1";
const E2E_BASE_URL = "http://localhost:3001";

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
// Removed from the simple voucher on both kinds: payment history rows
// (method/reference), signature lines. Checked against the rendered DOM
// text, which keeps Myanmar combining marks intact (PDF extraction drops
// some of them).
const REMOVED_TOKENS: Record<Locale, string[]> = {
  en: ["paymenthistory", "reference", "signature", "cash", "bank"],
  my: ["ငွေပေးချေမှု", "ကိုးကား", "လက်မှတ်"],
};
// Sale-only removals: shrinkage and the old extra columns/sections.
const SALE_REMOVED_TOKENS: Record<Locale, string[]> = {
  en: ["shrinkage", "weightout", "lotreference", "subtotal"],
  my: ["ကျုံ့ဆုတ်", "ထွက်ရှိအလေးချိန်"],
};
const THANK_YOU: Record<Locale, string> = {
  en: "Thank you!",
  my: "ကျေးဇူးတင်ပါသည်။",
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

async function fetchTotalsByLocale(
  api: APIRequestContext,
  owner: Session,
  kind: Kind,
  id: number | string,
): Promise<Record<Locale, LocaleTotals>> {
  const segment = kind === "purchase" ? "purchases" : "sales";
  const out = {} as Record<Locale, LocaleTotals>;
  for (const locale of ["en", "my"] as Locale[]) {
    // The voucher language follows Accept-Language, not a query param.
    const response = await api.fetch(
      `${E2E_API_URL}/${segment}/${id}/voucher`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${owner.token}`,
          "Accept-Language": locale,
        },
      },
    );
    if (!response.ok()) {
      throw new Error(`Voucher fetch failed for ${segment}/${id}: ${response.status()}`);
    }
    const voucher = (await response.json()) as {
      data: {
        totals: {
          paid_amount: number;
          balance: number;
          status_label: string;
        };
      };
    };
    out[locale] = {
      paidAmount: voucher.data.totals.paid_amount,
      balanceAmount: voucher.data.totals.balance,
      statusLabel: voucher.data.totals.status_label,
    };
  }
  return out;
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

type LocaleTotals = {
  paidAmount: number;
  balanceAmount: number;
  statusLabel: string;
};

type PurchaseFixture = {
  id: number | string;
  voucherNo: string;
  partyName: string;
  items: PurchaseItemMeta[];
  totalWeight: number;
  totalAmount: number;
  totalsByLocale: Record<Locale, LocaleTotals>;
};

type SaleFixture = {
  id: number | string;
  voucherNo: string;
  partyName: string;
  lines: SaleLineMeta[];
  totalOut: number;
  totalSold: number;
  totalShrink: number;
  totalRevenue: number;
  totalsByLocale: Record<Locale, LocaleTotals>;
};

type Lot = { id: number | string; voucher_no: string | null };

async function createPurchase(
  api: APIRequestContext,
  owner: Session,
  rubberType: { id: number | string; name: string },
  seller: { id: number | string; name: string },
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
    partyName: seller.name,
    items: metas,
    totalWeight: itemCount * 5,
    totalAmount: metas.reduce((sum, item) => sum + item.amount, 0),
    totalsByLocale: undefined as unknown as Record<Locale, LocaleTotals>,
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
    partyName: `PR Buyer ${suffix}`,
    lines: metas,
    totalOut: lineCount,
    totalSold: lineCount * 0.9,
    totalShrink: lineCount * 0.1,
    totalRevenue: metas.reduce((sum, line) => sum + line.revenue, 0),
    totalsByLocale: undefined as unknown as Record<Locale, LocaleTotals>,
  };
}

const plain = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 0 });

// A4 rows read "5.00 lb  4,500 Ks  22,500 Ks"; 80mm rows read
// "5.00 lb x 4,500  22,500 Ks" (price without the Ks suffix).
function purchaseRowTail(item: PurchaseItemMeta, size: Size): string {
  return size === "a4"
    ? normalize(lb(item.weight) + kyats(item.price) + kyats(item.amount))
    : normalize(
        `${lb(item.weight)} x ${plain(item.price)}` + kyats(item.amount),
      );
}

function saleRowTail(line: SaleLineMeta, size: Size): string {
  return size === "a4"
    ? normalize(lb(line.sold) + kyats(line.price) + kyats(line.revenue))
    : normalize(`${lb(line.sold)} x ${plain(line.price)}` + kyats(line.revenue));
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
  let purchase20: PurchaseFixture;
  let longNamePurchase: PurchaseFixture;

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
    const seller = await e2eApiCall<{ id: number | string; name: string }>(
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
    typicalPurchase.totalsByLocale = await fetchTotalsByLocale(
      api,
      owner,
      "purchase",
      typicalPurchase.id,
    );
    typicalSale.totalsByLocale = await fetchTotalsByLocale(
      api,
      owner,
      "sale",
      typicalSale.id,
    );

    purchase20 = await createPurchase(api, owner, rubber, seller, {
      itemCount: 20,
      paymentCount: 1,
    });

    // Very long seller and rubber-type names for the wrapping screenshot.
    const longSeller = await e2eApiCall<{ id: number | string }>(
      api,
      owner,
      "POST",
      "/sellers",
      {
        name: `Longname Seller ${suffix} With A Very Long Name For Wrapping`,
        phone: "0910000003",
      },
    );
    const longType = await e2eApiCall<{ id: number | string }>(
      api,
      owner,
      "POST",
      "/rubber-types",
      {
        code: `LN${suffix}`,
        name_en: `Very Long Rubber Type Name ${suffix} Extra Long`,
        name_my: `Very Long Rubber Type Name ${suffix} Extra Long`,
        sort_order: 0,
      },
    );
    longNamePurchase = await createPurchase(
      api,
      owner,
      {
        id: longType.id,
        name: `Very Long Rubber Type Name ${suffix} Extra Long`,
      },
      { id: longSeller.id, name: `Longname Seller ${suffix} With A Very Long Name For Wrapping` },
      { itemCount: 2, paymentCount: 1 },
    );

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

          // Every item row (name + weight + price + amount) is present.
          for (const item of fixture.items) {
            const name = normalize(item.name);
            const tail =
              kind === "purchase"
                ? purchaseRowTail(item as PurchaseItemMeta, size)
                : saleRowTail(item as SaleLineMeta, size);
            expect(full).toContain(name);
            expect(full).toContain(tail);
          }

          // Voucher number and date are printed.
          const fixtureFull = kind === "purchase" ? typicalPurchase : typicalSale;
          expect(full).toContain(normalize(fixtureFull.voucherNo));
          expect(full).toContain(normalize(yangonDate()));

          // Totals block: total, paid, still to pay.
          const totalAmount =
            kind === "purchase"
              ? typicalPurchase.totalAmount
              : typicalSale.totalRevenue;
          const totals = fixtureFull.totalsByLocale[locale];
          expect(full).toContain(normalize(kyats(totalAmount)));
          expect(full).toContain(normalize(kyats(totals.paidAmount)));
          expect(full).toContain(normalize(kyats(totals.balanceAmount)));

          // Rendered-text checks (DOM keeps Myanmar marks PDF extraction drops):
          // party name, status word, thank-you line present; removed payment
          // history/method/reference/signature texts absent.
          const domText = normalize(
            await page.locator("article.print-area").innerText(),
          );
          expect(domText).toContain(normalize(fixtureFull.partyName));
          expect(domText).toContain(normalize(totals.statusLabel));
          expect(domText).toContain(normalize(THANK_YOU[locale]));
          for (const token of REMOVED_TOKENS[locale]) {
            expect(domText.includes(normalize(token)), `absent: ${token}`).toBe(false);
          }

          // Sale vouchers must never expose cost, profit or shrinkage, nor
          // the removed lot-reference/weight-out/subtotal columns.
          if (kind === "sale") {
            for (const token of COST_PROFIT_TOKENS[locale]) {
              expect(domText.includes(normalize(token))).toBe(false);
              expect(full.includes(normalize(token))).toBe(false);
            }
            for (const token of SALE_REMOVED_TOKENS[locale]) {
              expect(domText.includes(normalize(token)), `absent: ${token}`).toBe(false);
            }
            expect(full.includes(normalize("shrinkage"))).toBe(false);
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

  test("25-line sale A4 en: simple design fits one page with every row", async ({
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

    expect(sizes.length).toBe(1);
    expect(sizes[0].width).toBeCloseTo(A4_WIDTH_PT, 0);

    const full = normalize(pageTexts.join(""));
    for (const line of longSale25.lines) {
      expect(full).toContain(saleRowTail(line, "a4"));
    }
    expect(countOccurrences(full, normalize(kyats(longSale25.totalRevenue)))).toBe(1);
    expect(full.includes(normalize("shrinkage"))).toBe(false);
  });

  for (const locale of ["en", "my"] as Locale[]) {
    test(`20-item purchase A4 ${locale}: fits one page`, async ({ page }) => {
      await signInVoucher(page.context(), page, owner, locale);
      await openPrintPage(page, `/purchases/${purchase20.id}/print`, "a4", locale);

      const buffer = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
      });
      const sizes = await pdfPageSizes(buffer);
      const pageTexts = await pdfPagesText(buffer);

      expect(sizes.length).toBe(1);
      const full = normalize(pageTexts.join(""));
      for (const item of purchase20.items) {
        expect(full).toContain(purchaseRowTail(item, "a4"));
      }
      expect(full).toContain(normalize(kyats(purchase20.totalAmount)));
    });
  }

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
        const tail = saleRowTail(line, "a4");
        const pages = pageTexts.filter((t) => normalize(t).includes(tail));
        expect(pages.length).toBe(1);
      }

      const full = normalize(pageTexts.join(""));
      expect(countOccurrences(full, normalize(kyats(longSale.totalRevenue)))).toBe(1);
      expect(full.includes(normalize("shrinkage"))).toBe(false);

      for (const token of COST_PROFIT_TOKENS[locale]) {
        expect(full.includes(token)).toBe(false);
      }
    });
  }

  test("60-line sale receipt en: multi-page, ~226pt wide, every line intact", async ({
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

    const name = normalize(longSale.lines[0].name);
    const pagesWithRows = pageTexts.filter((t) => normalize(t).includes(name));
    expect(pagesWithRows.length).toBeGreaterThan(1);

    // Receipt items have no table header to repeat; each two-line item
    // stays intact on exactly one page.
    for (const line of longSale.lines) {
      const tail = saleRowTail(line, "receipt");
      const pages = pageTexts.filter((t) => normalize(t).includes(tail));
      expect(pages.length).toBe(1);
    }

    const full = normalize(pageTexts.join(""));
    for (const token of COST_PROFIT_TOKENS.en) {
      expect(full.includes(token)).toBe(false);
    }
    expect(full.includes(normalize("shrinkage"))).toBe(false);
  });

  test("voucher screenshots and PDFs saved for visual check", async ({ page }) => {
    // Each shot starts from the default A4 size (the purchase voucher
    // otherwise remembers the previous shot's receipt size).
    await page.addInitScript(() => {
      window.localStorage.removeItem("purchase-voucher-print-size");
    });

    async function shot(
      url: string,
      locale: Locale,
      size: Size,
      base: string,
      viewport: { width: number; height: number },
    ) {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ media: "screen" });
      await signInVoucher(page.context(), page, owner, locale);
      await openPrintPage(page, url, size, locale);
      // Screen view (print CSS off? openPrintPage emulates print; go back to
      // screen media for the on-screen preview shot).
      await page.emulateMedia({ media: "screen" });
      await page
        .locator("article.print-area")
        .screenshot({ path: `test-results/${base}-screen.png` });
      // Print-layout shot at the paper size (Chromium print CSS rendering).
      await page.emulateMedia({ media: "print" });
      await page.screenshot({ path: `test-results/${base}-printlayout.png` });
      const buffer = await page.pdf({
        printBackground: true,
        preferCSSPageSize: true,
      });
      writeFileSync(`test-results/${base}.pdf`, buffer);
    }

    await shot(`/purchases/${typicalPurchase.id}/print`, "en", "a4", "voucher-purchase-a4-en", {
      width: 794,
      height: 1123,
    });
    await shot(`/purchases/${typicalPurchase.id}/print`, "my", "a4", "voucher-purchase-a4-my", {
      width: 794,
      height: 1123,
    });
    await shot(`/purchases/${typicalPurchase.id}/print`, "my", "receipt", "voucher-purchase-receipt-my", {
      width: 302,
      height: 900,
    });
    await shot(`/sales/${typicalSale.id}/print`, "en", "a4", "voucher-sale-a4-en", {
      width: 794,
      height: 1123,
    });
    await shot(`/sales/${typicalSale.id}/print`, "my", "receipt", "voucher-sale-receipt-my", {
      width: 302,
      height: 900,
    });
    await shot(`/purchases/${purchase20.id}/print`, "en", "a4", "voucher-purchase-20items-a4-en", {
      width: 794,
      height: 1123,
    });

    // Long seller name + long rubber type name: wraps, never clips.
    await page.setViewportSize({ width: 302, height: 900 });
    await page.emulateMedia({ media: "screen" });
    await signInVoucher(page.context(), page, owner, "my");
    await openPrintPage(page, `/purchases/${longNamePurchase.id}/print`, "receipt", "my");
    const article = page.locator("article.print-area");
    const overflow = await article.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 1);
    await page.emulateMedia({ media: "screen" });
    await article.screenshot({ path: "test-results/voucher-longnames-receipt-my-screen.png" });
    await page.emulateMedia({ media: "print" });
    await page.screenshot({ path: "test-results/voucher-longnames-receipt-my-printlayout.png" });
  });
});
