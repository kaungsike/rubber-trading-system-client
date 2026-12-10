import { expect, test } from "@playwright/test";

import { login, OWNER_CREDENTIALS } from "./support/api";
import {
  collectBrowserErrors,
  expectNoHorizontalOverflow,
  signIn,
} from "./support/ui";

test.describe("Stage 4: who-I-owe list (read-only)", () => {
  test("loads at 390px with no horizontal scroll, all touch targets >=44px, search and Pay links", async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(240_000);
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/pay-sellers");

    await expect(
      page.getByRole("main").getByRole("heading", { name: "Money I owe sellers" }),
    ).toBeVisible();
    await expect(page.getByText("Total still unpaid")).toBeVisible();
    await expect(
      page.getByLabel("Search sellers by name"),
    ).toBeVisible();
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

    // The e2e API throttles at 120 requests/minute; when this spec runs last
    // in the core project the first load can land on the error state. Recover
    // through the screen's own retry button instead of failing the suite.
    const settleDeadline = Date.now() + 80_000;
    for (;;) {
      const retry = page
        .getByRole("main")
        .getByRole("button", { name: "Try again" });
      if (await retry.isVisible()) {
        await retry.click();
        await page.waitForTimeout(3000);
      } else {
        const settledLinks = page
          .getByRole("main")
          .getByRole("link", { name: /Pay/ });
        const settledEmpty = page.getByText("Nothing left to pay");
        if (
          (await settledLinks.count()) > 0 ||
          (await settledEmpty.isVisible().catch(() => false))
        ) {
          break;
        }
        await page.waitForTimeout(3000);
      }
      if (Date.now() > settleDeadline) break;
    }

    const payLinks = page.getByRole("main").getByRole("link", { name: /Pay/ });
    const payCount = await payLinks.count();
    if (payCount > 0) {
      await expect(payLinks.first()).toBeVisible();
      const href = await payLinks.first().getAttribute("href");
      expect(href).toMatch(/^\/pay-sellers\//);
    } else {
      // No one is owed anything in this dataset: the empty state shows.
      await expect(page.getByText("Nothing left to pay")).toBeVisible();
    }

    await page.screenshot({
      path: "test-results/pay-owe-390px.png",
      fullPage: true,
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/pay-sellers");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Money I owe sellers" }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.screenshot({
      path: "test-results/pay-owe-1280px.png",
      fullPage: true,
    });

    expect(errors).toEqual([]);
  });
});
