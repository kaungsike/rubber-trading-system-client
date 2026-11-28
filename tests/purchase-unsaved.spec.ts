import { expect, test } from "@playwright/test";

import { login, OWNER_CREDENTIALS } from "./support/api";
import { collectBrowserErrors, signIn } from "./support/ui";

test("purchase form warns before leaving with unsaved changes", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  await signIn(context, page, owner);
  const errors = collectBrowserErrors(page);

  await page.goto("/purchases/new");

  // Enter a weight to mark the form dirty.
  const weightInput = page.locator('input[data-purchase-cell="0-weight"]');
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
