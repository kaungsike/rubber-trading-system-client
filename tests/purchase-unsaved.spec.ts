import { expect, test } from "@playwright/test";

import {
  apiCall,
  login,
  OWNER_CREDENTIALS,
  yangonDate,
} from "./support/api";
import { collectBrowserErrors, signIn } from "./support/ui";

test("purchase form warns before leaving with unsaved changes", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  // The Buy screen only enables types priced today. Reuse an already-priced
  // type when there is one; otherwise price the first type (one API call)
  // instead of seeding a whole fixture (keeps the core run under the API
  // throttle).
  const today = yangonDate();
  const latest = await apiCall<{
    items: Array<{
      rubber_type_id: number | string;
      code: string;
      price_date: string | null;
      price_per_lb: number | null;
    }>;
  }>(request, owner, "GET", `/daily-prices/latest?date=${today}`);
  let priced = latest.items.find(
    (item) => item.price_per_lb !== null && item.price_date === today,
  );
  if (!priced) {
    const first = latest.items[0];
    if (!first) throw new Error("No rubber types available.");
    await apiCall(request, owner, "PUT", "/daily-prices", {
      date: today,
      prices: [{ rubber_type_id: first.rubber_type_id, price_per_lb: 4500 }],
    });
    priced = first;
  }
  await signIn(context, page, owner);
  const errors = collectBrowserErrors(page);

  await page.goto("/purchases/new");
  await expect(
    page.getByRole("main").getByRole("heading", { name: "Buy rubber" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: new RegExp(priced.code) })
    .click();

  // Enter a weight to mark the form dirty.
  const weightInput = page.locator("input[id^='buy-weight-']").first();
  await weightInput.fill("2.00");
  await expect(weightInput).toHaveValue("2.00");

  // Attempting to navigate away must raise a beforeunload dialog.
  const dialogPromise = page.waitForEvent("dialog");
  // Navigate without awaiting: the beforeunload dialog cancels the navigation,
  // so awaiting `page.evaluate` here would hang on the unload sequence.
  void page.evaluate(() => {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentionally triggers beforeunload in a test
    window.location.href = "/dashboard";
  });
  const dialog = await dialogPromise;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.dismiss();

  // Navigation was cancelled: still on the purchase form with the value intact.
  await expect(page).toHaveURL("/purchases/new");
  await expect(weightInput).toHaveValue("2.00");

  expect(errors).toEqual([]);
});
