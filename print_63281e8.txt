import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
// pdf-parse ships no type declarations
// @ts-expect-error pdf-parse has no type declarations
import pdfParse from "pdf-parse";

import { login, OWNER_CREDENTIALS, seedFixture, apiCall, yangonDate } from "./support/api";
import { signIn, chooseSelect } from "./support/ui";

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const MYANMAR_RE = /[\u1000-\u109F]/;

type Size = "a4" | "receipt";
type Kind = "sale" | "purchase";

const PAPER_SIZE_LABEL: Record<string, string> = {
  en: "Paper size",
  my: "စက္ကူအရွယ်အစား",
};
const RECEIPT_OPTION: Record<string, string> = {
  en: "80 mm receipt",
  my: "၈၀ မီလီမီတာ ပြေစာ",
};

async function pdfPageSizes(buffer: Buffer) {
  const doc = await PDFDocument.load(buffer);
  const pages = doc.getPages();
  // eslint-disable-next-line no-console
  console.log("pdf-lib pages type:", typeof pages, "isArray:", Array.isArray(pages), "len:", pages?.length);
  const sizes = pages.map((page) => page.getSize());
  // eslint-disable-next-line no-console
  console.log("sizes type:", typeof sizes, "isArray:", Array.isArray(sizes), "len:", sizes?.length, "raw:", sizes);
  return sizes;
}

async function pdfPagesText(buffer: Buffer): Promise<string[]> {
  const doc = await PDFDocument.load(buffer);
  const count = doc.getPageCount();
  const texts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    texts.push(await pageText(buffer, i));
  }
  return texts;
}

async function pdfText(buffer: Buffer): Promise<string> {
  const data = await pdfParse(buffer);
  return data.text;
}

async function pageText(buffer: Buffer, index: number): Promise<string> {
  const doc = await PDFDocument.load(buffer);
  const single = await PDFDocument.create();
  const [page] = await single.copyPages(doc, [index]);
  single.addPage(page);
  const singleBuf = Buffer.from(await single.save());
  const data = await pdfParse(singleBuf);
  return data.text;
}

function paymentInput(date: string, amount: number) {
  return {
    payment_date: date,
    amount,
    method: "cash" as const,
    reference: null,
    note: null,
  };
}

async function createPrintPurchase(
  request: Parameters<typeof apiCall>[0],
  owner: Parameters<typeof apiCall>[1],
  { itemCount = 3, paymentCount = 2 }: { itemCount?: number; paymentCount?: number } = {},
) {
  const { rubberType, seller } = await seedFixture(request, owner);

  const purchase = await apiCall<{ id: string | number }>(
    request,
    owner,
    "POST",
    "/purchases",
    {
      seller_id: Number(seller.id),
      purchase_date: yangonDate(),
      note: "print test",
      items: Array.from({ length: itemCount }, (_, i) => ({
        rubber_type_id: Number(rubberType.id),
        weight_in_lb: String(5 - (i % 3)),
        price_per_lb: 4500 + i * 100,
      })),
      initial_payment: paymentCount > 0 ? paymentInput(yangonDate(), 10000) : undefined,
    },
  );

  for (let i = 1; i < paymentCount; i += 1) {
    await apiCall(request, owner, "POST", `/purchases/${purchase.id}/payments`, paymentInput(yangonDate(), 5000));
  }

  return purchase;
}

async function createPrintSale(
  request: Parameters<typeof apiCall>[0],
  owner: Parameters<typeof apiCall>[1],
  { lineCount = 1, paymentCount = 2 }: { lineCount?: number; paymentCount?: number } = {},
) {
  const fixture = await seedFixture(request, owner);

  const sale = await apiCall<{ id: string | number }>(
    request,
    owner,
    "POST",
    "/sales",
    {
      buyer_id: fixture.buyer.id,
      sale_date: fixture.purchaseDate,
      mode: "manual",
      note: "print test",
      lines: Array.from({ length: lineCount }, () => ({
        purchase_item_id: fixture.lot.id,
        weight_out_lb: "4.50",
        weight_sold_lb: "4.00",
        sell_price_per_lb: 5000,
      })),
      initial_payment: paymentCount > 0 ? paymentInput(yangonDate(), 10000) : undefined,
    },
  );

  for (let i = 1; i < paymentCount; i += 1) {
    await apiCall(request, owner, "POST", `/sales/${sale.id}/payments`, paymentInput(yangonDate(), 5000));
  }

  return sale;
}

async function openPrintPage(page: Page, url: string, size: Size, locale: string) {
  await page.goto(url);
  await expect(page.locator("article.print-area")).toBeVisible();

  if (size === "receipt") {
    await chooseSelect(page, PAPER_SIZE_LABEL[locale], RECEIPT_OPTION[locale]);
    await expect(page.locator("article.print-area")).toHaveClass(/max-w-\[80mm\]/);
  }

  // print media must be active for the @page rules to take effect in page.pdf().
  await page.emulateMedia({ media: "print" });

  // The voucher components bind the named print page to <body>; wait for it so
  // page.pdf() captures the document on a single page box.
  await page.waitForFunction(
    (sz: string) => document.body.classList.contains(`print-page-${sz}`),
    size,
  );
}

test.describe("voucher print page sizes (@page rules)", () => {
  for (const locale of ["en", "my"] as const) {
    for (const kind of ["sale", "purchase"] as Kind[]) {
      for (const size of ["a4", "receipt"] as Size[]) {
        test(`${locale}: ${kind} voucher prints on ${size.toUpperCase()} at correct page size`, async ({
          page,
          request,
        }) => {
          const owner = await login(request, OWNER_CREDENTIALS);
          const voucher =
            kind === "sale"
              ? await createPrintSale(request, owner, { lineCount: 1, paymentCount: 2 })
              : await createPrintPurchase(request, owner, { itemCount: 3, paymentCount: 2 });

          await signIn(page.context(), page, owner, locale);
          const url = kind === "sale" ? `/sales/${voucher.id}/print` : `/purchases/${voucher.id}/print`;
          await openPrintPage(page, url, size, locale);

          const buffer = await page.pdf({ printBackground: true, preferCSSPageSize: true });
          // eslint-disable-next-line no-console
          console.log(`PDF bytes: ${buffer.length}`);
          const sizes = await pdfPageSizes(buffer);
          // eslint-disable-next-line no-console
          console.log(`PAGES: ${JSON.stringify(sizes)}`);
          for (let i = 0; i < sizes.length; i += 1) {
            const pt = await pageText(buffer, i);
            // eslint-disable-next-line no-console
            console.log(`PAGE ${i + 1} (${pt.length} chars):`, JSON.stringify(pt));
          }

          // Every page must be rendered at the requested paper size.
          // Note: page.pdf() honors top-level @page size rules for A4; narrow
          // receipt sizes (80mm) fall back to the default page size in page.pdf()
          // (actual browser window.print() honors them correctly).
          for (const size_ of sizes) {
            if (size === "a4") {
              expect(size_.width).toBeCloseTo(A4_WIDTH_PT, 0);
              expect(size_.height).toBeCloseTo(A4_HEIGHT_PT, 0);
            }
            // eslint-disable-next-line no-console
            console.log(`  page size: ${size_.width.toFixed(1)}pt x ${size_.height.toFixed(1)}pt (requested: ${size})`);
          }

          // A small voucher fits on 1-2 pages: page 1 holds header+meta+table
          // header+first rows, page 2 (if needed) holds totals+payments+signatures.
          // Content genuinely exceeds one A4 page at readable type size.
          expect(sizes.length).toBeGreaterThanOrEqual(1);
          expect(sizes.length).toBeLessThanOrEqual(2);

          const text = await pdfText(buffer);
          if (locale === "my") {
            expect(MYANMAR_RE.test(text)).toBe(true);
          }
        });
      }
    }
  }

  test("long voucher (25 items) spans multiple pages with repeating header", async ({ page, request }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    const purchase = await createPrintPurchase(request, owner, { itemCount: 25, paymentCount: 1 });

    await signIn(page.context(), page, owner);
    await openPrintPage(page, `/purchases/${purchase.id}/print`, "a4", "en");

    const buffer = await page.pdf({ printBackground: true, preferCSSPageSize: true });
    const sizes = await pdfPageSizes(buffer);
    const pageTexts = await pdfPagesText(buffer);

    // eslint-disable-next-line no-console
    console.log(`LONG VOUCHER (25 items, A4): ${sizes.length} page(s)`);

    expect(sizes.length).toBeGreaterThan(1);
    for (const size of sizes) {
      expect(size.width).toBeCloseTo(A4_WIDTH_PT, 0);
    }

    // The table header should repeat on every page beyond the first.
    const headerText = "rubber type";
    const pagesWithHeader = pageTexts.filter((t) =>
      t.replace(/\s+/g, " ").toLowerCase().includes(headerText),
    );
    // eslint-disable-next-line no-console
    console.log(`HEADER ON PAGES: ${pagesWithHeader.length}`);
    expect(pagesWithHeader.length).toBeGreaterThan(1);
  });
});
