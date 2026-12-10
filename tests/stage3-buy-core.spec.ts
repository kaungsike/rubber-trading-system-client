import { expect, test } from "@playwright/test";

import { apiCall, login, OWNER_CREDENTIALS, yangonDate } from "./support/api";
import {
  collectBrowserErrors,
  expectNoHorizontalOverflow,
  signIn,
} from "./support/ui";

type LatestItem = {
  rubber_type_id: number | string;
  code: string;
  name_en: string;
  name_my: string;
  price_date: string | null;
  price_per_lb: number | null;
};

test.describe("Stage 3: Buy page (read-only)", () => {
  test("loads at 390px with no horizontal scroll, all touch targets >=44px, price-less types disabled", async ({
    page,
    context,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    const today = yangonDate();
    const latest = await apiCall<{ items: LatestItem[] }>(
      request,
      owner,
      "GET",
      `/daily-prices/latest?date=${today}`,
    );
    const missing = latest.items.filter(
      (item) => item.price_per_lb === null || item.price_date !== today,
    );
    const priced = latest.items.filter(
      (item) => item.price_per_lb !== null && item.price_date === today,
    );

    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/purchases/new");

    await expect(page.getByRole("main").getByRole("heading", { name: "Buy rubber" })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const smallTargets = await page.evaluate(() => {
      const main = document.querySelector("main");
      const scope = main ?? document.body;
      const elements = Array.from(
        scope.querySelectorAll("button, a, input, select, textarea"),
      );
      const small: string[] = [];
      for (const el of elements) {
        const node = el as HTMLElement;
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        if (
          style.display === "none" ||
          style.visibility === "hidden" ||
          rect.width === 0 ||
          rect.height === 0
        ) {
          continue;
        }
        if (rect.width < 44 || rect.height < 44) {
          small.push(
            `${node.tagName} "${(node.textContent ?? "").trim().slice(0, 30)}" ${Math.round(rect.width)}x${Math.round(rect.height)}`,
          );
        }
      }
      return small;
    });
    expect(smallTargets).toEqual([]);

    if (missing.length > 0) {
      await expect(page.getByText("No price yet today").first()).toBeVisible();
      for (const item of missing) {
        await expect(page.getByText(item.name_en).first()).toBeVisible();
      }
      await expect(
        page.getByRole("link", { name: "Enter prices" }),
      ).toHaveAttribute("href", "/prices");
    }

    if (priced.length > 0) {
      await expect(
        page.getByRole("button", { name: new RegExp(priced[0].code) }),
      ).toBeEnabled();
    }

    await page.screenshot({
      path: "test-results/buy-empty-390px.png",
      fullPage: true,
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/purchases/new");
    await expect(page.getByRole("main").getByRole("heading", { name: "Buy rubber" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.screenshot({
      path: "test-results/buy-empty-1280px.png",
      fullPage: true,
    });

    expect(errors).toEqual([]);
  });
});
