import { expect, test } from "@playwright/test";

import {
  login,
  OWNER_CREDENTIALS,
  seedFixture,
} from "./support/api";
import {
  chooseSelect,
  collectBrowserErrors,
  signIn,
} from "./support/ui";

test("purchase data is visible in the list, detail, and voucher", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  const fixture = await seedFixture(request, owner);
  await signIn(context, page, owner);
  const errors = collectBrowserErrors(page);

  await page.goto(
    `/purchases?q=${encodeURIComponent(fixture.purchase.voucher_no)}`,
  );
  await expect(
    page.getByText(fixture.purchase.voucher_no).first(),
  ).toBeVisible();

  await page.goto(`/purchases/${fixture.purchase.id}`);
  await expect(
    page
      .getByRole("main")
      .getByRole("heading", { name: fixture.purchase.voucher_no }),
  ).toBeVisible();
  await expect(page.getByText("22,500 Ks").first()).toBeVisible();

  await page.goto(`/purchases/${fixture.purchase.id}/print`);
  const voucher = page.locator("article");
  await expect(voucher).toContainText("Purchase Voucher");
  await expect(voucher).toContainText(fixture.purchase.voucher_no);

  await chooseSelect(page, "Paper size", "80 mm receipt");
  await expect(voucher).toHaveClass(/max-w-\[80mm\]/);

  expect(errors).toEqual([]);
});
