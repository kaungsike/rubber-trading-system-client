import { expect, test } from "@playwright/test";

import { API_URL, login, OWNER_CREDENTIALS } from "./support/api";
import { collectBrowserErrors, signIn } from "./support/ui";

const VIEWPORTS = [
  { name: "phone-360x640", width: 360, height: 640 },
  { name: "phone-390x844", width: 390, height: 844 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
];

const BASE_PAGES = [
  "/dashboard",
  "/prices",
  "/sellers",
  "/buyers",
  "/purchases",
  "/purchases/new",
  "/stock",
  "/sales",
  "/sales/new",
  "/rubber-types",
  "/expenses",
  "/reports",
  "/settings",
  "/help",
  "/login",
];

const REPORT_TABS = [
  "profit",
  "sales",
  "purchases",
  "stock",
  "balances",
  "expenses",
  "rubberTypes",
  "staff",
  "lossMaking",
];

type IdRef = { id: string | number };
type TokenRef = { token: string };
type ItemsRef = { items: Array<IdRef> };

let purchaseId: string | number | null = null;
let saleId: string | number | null = null;

async function postJson(path: string, body: unknown, token: string) {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return (await response.json()) as { data: unknown };
}

async function ensureSeeded(): Promise<void> {
  if (purchaseId !== null && saleId !== null) {
    return;
  }

  const loginResponse = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(OWNER_CREDENTIALS),
  });
  const loginPayload = (await loginResponse.json()) as { data: unknown };
  const token = (loginPayload.data as TokenRef).token;

  const rubberType = await postJson(
    "/rubber-types",
    { code: `RT${Date.now()}`, name_en: "Audit", name_my: "Audit", sort_order: 0 },
    token,
  );
  const seller = await postJson(
    "/sellers",
    { name: "Audit Seller", company_name: "Audit Co", phone: "0910000001" },
    token,
  );
  const purchase = await postJson(
    "/purchases",
    {
      seller_id: (seller.data as IdRef).id,
      purchase_date: "2026-01-01",
      note: "mobile audit",
      items: [
        {
          rubber_type_id: (rubberType.data as IdRef).id,
          weight_in_lb: "5.00",
          price_per_lb: "4500",
        },
      ],
    },
    token,
  );
  purchaseId = (purchase.data as IdRef).id;

  const purchaseDetailResponse = await fetch(`${API_URL}/purchases/${purchaseId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const purchaseDetail = (await purchaseDetailResponse.json()) as {
    data: ItemsRef;
  };
  const itemId = purchaseDetail.data.items[0].id;

  const buyer = await postJson(
    "/buyers",
    { name: "Audit Buyer", company_name: "Audit Buyer Co", phone: "0910000002", address: "Yangon" },
    token,
  );
  const sale = await postJson(
    "/sales",
    {
      buyer_id: (buyer.data as IdRef).id,
      sale_date: "2026-01-01",
      mode: "manual",
      note: "mobile audit",
      lines: [
        { purchase_item_id: itemId, weight_out_lb: "5.00", weight_sold_lb: "4.50", sell_price_per_lb: "5000" },
      ],
    },
    token,
  );
  saleId = (sale.data as IdRef).id;
}

test.describe("mobile / tablet audit", () => {
  for (const viewport of VIEWPORTS) {
    test.describe(viewport.name, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } });

      test.beforeEach(async ({ page, request }) => {
        const owner = await login(request, OWNER_CREDENTIALS);
        await signIn(page.context(), page, owner);
      });

      for (const pagePath of [...BASE_PAGES, ...REPORT_TABS.map((tab) => `/reports?tab=${tab}`)]) {
        test(`no horizontal overflow or console errors on ${pagePath}`, async ({
          page,
        }) => {
          const errors = collectBrowserErrors(page);

          await page.goto(pagePath);

          await expect(page.getByRole("main")).toBeVisible();

          const size = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          }));

          expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth + 1);
          expect(errors).toEqual([]);
        });
      }

      for (const label of [
        "purchases detail",
        "purchases edit",
        "sales detail",
        "sales edit",
      ]) {
        test(`no horizontal overflow or console errors on ${label}`, async ({
          page,
        }) => {
          const errors = collectBrowserErrors(page);

          await ensureSeeded();

          const path =
            label === "purchases detail"
              ? `/purchases/${purchaseId}`
              : label === "purchases edit"
                ? `/purchases/${purchaseId}/edit`
                : label === "sales detail"
                  ? `/sales/${saleId}`
                  : `/sales/${saleId}/edit`;

          await page.goto(path);

          await expect(page.getByRole("main")).toBeVisible();

          const size = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
          }));

          expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth + 1);
          expect(errors).toEqual([]);
        });
      }
    });
  }
});
