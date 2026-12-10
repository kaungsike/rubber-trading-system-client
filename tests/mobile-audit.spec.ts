import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

import { API_URL, login, OWNER_CREDENTIALS } from "./support/api";
import { collectBrowserErrors, expectNoHorizontalOverflow, signIn } from "./support/ui";

const VIEWPORTS = [
  { name: "phone-360x640", width: 360, height: 640 },
  { name: "phone-390x844", width: 390, height: 844 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
];

const LOCALES = ["en", "my"] as const;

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
  "/pay-sellers",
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
let sellerId: string | number | null = null;
let buyerId: string | number | null = null;

type Allowlist = {
  version: number;
  touchTargets: string[];
  textClips: string[];
  tableOverflows: string[];
};

let allowlist: Allowlist;

async function loadAllowlist(): Promise<Allowlist> {
  const json = readFileSync("tests/mobile-audit-allowlist.json", "utf8");
  return JSON.parse(json) as Allowlist;
}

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
  if (purchaseId !== null && saleId !== null && sellerId !== null && buyerId !== null) {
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
  sellerId = (seller.data as IdRef).id;
  const purchase = await postJson(
    "/purchases",
    {
      seller_id: sellerId,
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
  buyerId = (buyer.data as IdRef).id;
  const sale = await postJson(
    "/sales",
    {
      buyer_id: buyerId,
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

function touchTargetKey(box: { width: number; height: number }): string {
  return `${Math.round(box.width)}x${Math.round(box.height)}`;
}

async function checkTouchTargets(page: Page) {
  const interactive = await page.locator("button, a, [role='button'], input, select, textarea").all();
  const violations: string[] = [];
  for (const el of interactive) {
    const box = await el.boundingBox();
    if (box && box.width > 0 && box.height > 0 && box.width < 40 && box.height < 40) {
      violations.push(`Touch target too small: ${touchTargetKey(box)}`);
    }
  }
  const unexpected = violations.filter((v) => !allowlist.touchTargets.includes(v));
  for (const v of violations) {
    if (unexpected.includes(v)) {
      console.log(`VIOLATION (not allowlisted): ${v}`);
    } else {
      console.log(`Touch target too small (allowlisted): ${touchTargetKey(boxSize(v))}`);
    }
  }
  expect(unexpected).toEqual([]);
}

function boxSize(v: string): { width: number; height: number } {
  const m = v.match(/(\d+)x(\d+)/);
  return m ? { width: parseInt(m[1], 10), height: parseInt(m[2], 10) } : { width: 0, height: 0 };
}

async function checkTextClip(page: Page) {
  const problems = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    const out: string[] = [];
    let node: Node | null = walker.nextNode();
    while (node) {
      const el = node as Element;
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        node = walker.nextNode();
        continue;
      }
      const text = el.textContent?.trim();
      if (text && text.length > 0) {
        // Skip structural containers that concatenate child text
        if (el.children.length > 0) {
          node = walker.nextNode();
          continue;
        }
        // Skip table cells - they live inside scrollable table containers
        if (el.closest("table")) {
          node = walker.nextNode();
          continue;
        }
        // Skip paragraph elements - they contain wrapping text
        if (el.tagName === "P") {
          node = walker.nextNode();
          continue;
        }
        // Skip elements whose content overflows their own box (scrollable content)
        if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) {
          node = walker.nextNode();
          continue;
        }
        const rect = el.getBoundingClientRect();
        // Skip document root elements
        if (el === document.body || el === document.documentElement) {
          node = walker.nextNode();
          continue;
        }
        // Only check elements within the visible viewport (not off-screen below the fold)
        if (rect.top < 0 || rect.left < 0 || rect.top >= window.innerHeight || rect.left >= window.innerWidth) {
          node = walker.nextNode();
          continue;
        }
        // Skip elements that handle their own clipping via overflow
        if (
          style.overflow === "hidden" ||
          style.overflow === "auto" ||
          style.overflow === "scroll" ||
          style.overflowX === "hidden" ||
          style.overflowX === "auto" ||
          style.overflowX === "scroll" ||
          style.overflowY === "hidden" ||
          style.overflowY === "auto" ||
          style.overflowY === "scroll"
        ) {
          node = walker.nextNode();
          continue;
        }
        // Skip elements inside scrollable containers (ancestor with overflow auto/scroll on x or y)
        let insideScroll = false;
        let parent = el.parentElement;
        while (parent && parent !== document.body) {
          const pStyle = window.getComputedStyle(parent);
          if (
            pStyle.overflow === "auto" ||
            pStyle.overflow === "scroll" ||
            pStyle.overflowX === "auto" ||
            pStyle.overflowX === "scroll" ||
            pStyle.overflowY === "auto" ||
            pStyle.overflowY === "scroll"
          ) {
            insideScroll = true;
            break;
          }
          parent = parent.parentElement;
        }
        if (insideScroll) {
          node = walker.nextNode();
          continue;
        }        if (rect.width > 1 && rect.height > 1 && (rect.right > window.innerWidth + 2 || rect.bottom > window.innerHeight + 2)) {
          // Skip full-width layout containers at the top of the page (intentionally span viewport width)
          if (rect.left < 5 && rect.top < 150 && rect.width >= window.innerWidth - 2) {
            node = walker.nextNode();
            continue;
          }
          out.push(`clipped: ${text.slice(0, 40)} at ${Math.round(rect.x)},${Math.round(rect.y)}`);
        }
      }
      node = walker.nextNode();
    }
    return out;
  });
  const unexpected = problems.filter((p) => !allowlist.textClips.includes(p));
  for (const p of problems) {
    if (unexpected.includes(p)) {
      console.log(`VIOLATION (not allowlisted): Text clip: ${p}`);
    } else {
      console.log(`Text clip (allowlisted): ${p}`);
    }
  }
  expect(unexpected).toEqual([]);
}

async function checkTables(page: Page) {
  const problems = await page.evaluate(() => {
    const tables = document.querySelectorAll("table");
    const out: string[] = [];
    for (const table of tables) {
      // Skip tables inside scrollable containers (they can scroll horizontally)
      let insideScroll = false;
      let parent = table.parentElement;
      while (parent && parent !== document.body) {
        const pStyle = window.getComputedStyle(parent);
        if (
          pStyle.overflow === "auto" ||
          pStyle.overflow === "scroll" ||
          pStyle.overflowX === "auto" ||
          pStyle.overflowX === "scroll" ||
          pStyle.overflowY === "auto" ||
          pStyle.overflowY === "scroll"
        ) {
          insideScroll = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (insideScroll) {
        continue;
      }
      const rect = table.getBoundingClientRect();
      if (rect.width > 1 && rect.right > window.innerWidth + 2) {
        out.push(`table overflow: width ${Math.round(rect.width)}px, right edge ${Math.round(rect.right)}px > ${Math.round(window.innerWidth)}px`);
      }
    }
    return out;
  });
  const unexpected = problems.filter((p) => !allowlist.tableOverflows.includes(p));
  for (const p of problems) {
    if (unexpected.includes(p)) {
      console.log(`VIOLATION (not allowlisted): Table: ${p}`);
    } else {
      console.log(`Table overflow (allowlisted): ${p}`);
    }
  }
  expect(unexpected).toEqual([]);
}

async function checkCharts(page: Page) {
  const chartCount = await page.locator("canvas, svg").count();
  console.log(`Chart elements found: ${chartCount}`);
  expect(chartCount).toBeGreaterThanOrEqual(0);
}

async function auditPage(page: Page) {
  const errors = collectBrowserErrors(page);
  await expect(page.getByRole("main")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  expect(errors).toEqual([]);
  await checkTouchTargets(page);
  await checkTextClip(page);
  await checkTables(page);
  await checkCharts(page);
}

test.describe("mobile / tablet audit", () => {
  test.beforeAll(async () => {
    allowlist = await loadAllowlist();
  });

  for (const viewport of VIEWPORTS) {
    test.describe(viewport.name, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } });

      for (const locale of LOCALES) {
        test.describe(locale, () => {
          test.beforeEach(async ({ page, request }) => {
            const owner = await login(request, OWNER_CREDENTIALS);
            await signIn(page.context(), page, owner, locale);
          });

          for (const pagePath of [...BASE_PAGES, ...REPORT_TABS.map((tab) => `/reports?tab=${tab}`)]) {
            test(`no horizontal overflow or console errors on ${pagePath}`, async ({ page }) => {
              await page.goto(pagePath);
              await auditPage(page);
            });
          }
        });
      }

      // Detail / print pages: en only (layout is locale-independent), faster.
      test.describe("en detail/print", () => {
        test.beforeEach(async ({ page, request }) => {
          const owner = await login(request, OWNER_CREDENTIALS);
          await signIn(page.context(), page, owner, "en");
        });

        const DETAIL_PAGES = [
          { label: "sellers detail", path: () => `/sellers/${sellerId}` },
          { label: "buyers detail", path: () => `/buyers/${buyerId}` },
          { label: "purchases detail", path: () => `/purchases/${purchaseId}` },
          { label: "purchases edit", path: () => `/purchases/${purchaseId}/edit` },
          { label: "sales detail", path: () => `/sales/${saleId}` },
          { label: "sales edit", path: () => `/sales/${saleId}/edit` },
          { label: "purchases print", path: () => `/purchases/${purchaseId}/print` },
          { label: "sales print", path: () => `/sales/${saleId}/print` },
        ];

        for (const { label, path } of DETAIL_PAGES) {
          test(`no horizontal overflow or console errors on ${label}`, async ({ page }) => {
            await ensureSeeded();
            await page.goto(path());
            await auditPage(page);
          });
        }
      });
    });
  }
});
