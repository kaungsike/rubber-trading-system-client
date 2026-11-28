import { expect, test } from "@playwright/test";

import { login, OWNER_CREDENTIALS } from "./support/api";
import { collectBrowserErrors, signIn } from "./support/ui";

const VIEWPORTS = [
  { name: "phone-360x640", width: 360, height: 640 },
  { name: "phone-390x844", width: 390, height: 844 },
  { name: "tablet-768x1024", width: 768, height: 1024 },
];

const PAGES = [
  "/dashboard",
  "/purchases",
  "/stock",
  "/sales",
  "/sales/new",
  "/sellers",
  "/buyers",
  "/rubber-types",
  "/prices",
  "/expenses",
  "/reports",
  "/settings",
  "/help",
];

test.describe("mobile / tablet audit", () => {
  for (const viewport of VIEWPORTS) {
    test.describe(viewport.name, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } });

      test.beforeEach(async ({ page, request }) => {
        const owner = await login(request, OWNER_CREDENTIALS);
        await signIn(page.context(), page, owner);
      });

      for (const pagePath of PAGES) {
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
    });
  }
});
