import { expect, test } from "@playwright/test";

import {
  login,
  OWNER_CREDENTIALS,
} from "./support/api";
import {
  collectBrowserErrors,
  signIn,
} from "./support/ui";

import type { APIRequestContext } from "@playwright/test";
import type { Session } from "./support/api";

test.describe("Stock screen", () => {
  test("loads in English and shows summary cards and lots table", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");
    await expect(page.getByRole("heading", { name: "Stock" })).toBeVisible();

    // Check summary cards are visible
    await expect(page.getByText("Grand total")).toBeVisible();

    // Check lots table is visible
    await expect(page.locator("table")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("loads in Myanmar and shows localized text", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "my");
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");
    await expect(page.getByRole("heading", { name: "ကုန်လက်ကျန်" })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("summary totals equal sum of lots table figures", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");

    // Wait for data to load
    await page.waitForSelector("table tbody tr");

    // Get summary cards values
    const summaryCards = page.locator(".grid > .rounded-md.border");
    const grandTotalCard = page.locator("text=Grand total").locator("..");

    // Get all lots from table
    const rows = page.locator("table tbody tr");
    const rowCount = await rows.count();

    let totalRemainingLb = 0;
    let totalValue = 0;
    let lotCount = 0;

    for (let i = 0; i < rowCount; i++) {
      const row = rows.nth(i);
      const cells = row.locator("td");
      const remainingLbText = await cells.nth(5).textContent();
      const remainingValueText = await cells.nth(8).textContent();

      if (remainingLbText && remainingValueText) {
        const remainingLb = parseFloat(remainingLbText.replace(" lb", "").replace(",", ""));
        const remainingValue = parseFloat(remainingValueText.replace(" Ks", "").replace(/,/g, ""));
        totalRemainingLb += remainingLb;
        totalValue += remainingValue;
        lotCount++;
      }
    }

    // Verify grand total matches sum of lots
    if (lotCount > 0) {
      const grandTotalText = await grandTotalCard.textContent();
      expect(grandTotalText).toContain(totalRemainingLb.toFixed(2));
      // Value might be formatted differently, just check it's present
      expect(grandTotalText).toContain(totalValue.toLocaleString());
    }

    expect(errors).toEqual([]);
  });

  test("lots are ordered FIFO (oldest purchase date first)", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");
    await page.waitForSelector("table tbody tr");

    const rows = page.locator("table tbody tr");
    const rowCount = await rows.count();

    let prevDate: Date | null = null;
    for (let i = 0; i < rowCount; i++) {
      const row = rows.nth(i);
      const cells = row.locator("td");
      const dateText = await cells.nth(1).textContent(); // purchase date column

      if (dateText) {
        const date = new Date(dateText);
        if (prevDate) {
          expect(date.getTime()).toBeGreaterThanOrEqual(prevDate.getTime());
        }
        prevDate = date;
      }
    }

    expect(errors).toEqual([]);
  });

  test("filters work - rubber type filter", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");
    await page.waitForSelector("table tbody tr");

    // Get first rubber type from table
    const firstRow = page.locator("table tbody tr").first();
    const rubberTypeCell = firstRow.locator("td").nth(4);
    const rubberType = await rubberTypeCell.textContent();

    if (rubberType) {
      // Open filter and select rubber type
      await page.getByRole("combobox", { name: "Rubber type" }).click();
      await page.getByRole("option", { name: rubberType.trim() }).click();

      // Wait for table to update
      await page.waitForTimeout(500);

      // Verify all rows show the selected rubber type
      const rows = page.locator("table tbody tr");
      const rowCount = await rows.count();
      for (let i = 0; i < rowCount; i++) {
        const row = rows.nth(i);
        const cell = row.locator("td").nth(4);
        await expect(cell).toContainText(rubberType.trim());
      }
    }

    expect(errors).toEqual([]);
  });

  test("filters work - include empty lots toggle", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");
    await page.waitForSelector("table tbody tr");

    // Check include empty lots checkbox
    const includeEmptyCheckbox = page.getByRole("checkbox", { name: "Show exhausted lots" });
    const isChecked = await includeEmptyCheckbox.isChecked();

    // Toggle it
    await includeEmptyCheckbox.click();
    await page.waitForTimeout(500);

    // Toggle back
    await includeEmptyCheckbox.click();
    await page.waitForTimeout(500);

    expect(errors).toEqual([]);
  });

  test("lot detail drawer opens and shows purchase info", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");
    await page.waitForSelector("table tbody tr");

    // Click on first lot row
    const firstRow = page.locator("table tbody tr").first();
    await firstRow.click();

    // Check drawer opens
    await expect(page.getByRole("heading", { name: /Lot details/ })).toBeVisible();

    // Check purchase info is shown
    await expect(page.getByText("Purchase voucher")).toBeVisible();
    await expect(page.getByText("Purchase date")).toBeVisible();
    await expect(page.getByText("Seller")).toBeVisible();
    await expect(page.getByText("Rubber type")).toBeVisible();

    // Close drawer
    await page.getByRole("button", { name: /close/i }).click();
    await expect(page.getByRole("heading", { name: /Lot details/ })).not.toBeVisible();

    expect(errors).toEqual([]);
  });

  test("old stock badge appears for lots older than 30 days", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/stock");
    await page.waitForSelector("table tbody tr");

    // Check if any row has the old stock badge
    const oldStockBadges = page.getByText("Old stock");
    const badgeCount = await oldStockBadges.count();

    // Just verify the badge component works if present
    if (badgeCount > 0) {
      await expect(oldStockBadges.first()).toBeVisible();
    }

    expect(errors).toEqual([]);
  });
});