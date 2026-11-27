import { expect, test } from "@playwright/test";

import {
  login,
  lotRemaining,
  OWNER_CREDENTIALS,
  seedFixture,
} from "./support/api";
import {
  chooseBuyer,
  chooseSelect,
  collectBrowserErrors,
  signIn,
} from "./support/ui";

test("four-step wizard records shrinkage and consumes stock", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  const fixture = await seedFixture(request, owner);
  await signIn(context, page, owner);
  const errors = collectBrowserErrors(page);

  await page.goto("/sales/new");
  await chooseBuyer(page, fixture.buyer.name);
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await chooseSelect(page, "Allocation mode", "Rubber type");
  await chooseSelect(page, "Rubber type", fixture.rubberType.name_en);
  await page.getByLabel("Default sell price (Ks/lb)").fill("5000");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  const line = page.locator("tbody tr", {
    hasText: fixture.purchase.voucher_no,
  });
  await expect(line).toBeVisible();
  const soldInput = line.locator("input").nth(1);
  await soldInput.fill("5.01");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByText("Use up to two decimal places.").first(),
  ).toBeVisible();

  await soldInput.fill("4.50");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page.getByText("4.50 lb").first()).toBeVisible();
  await expect(page.getByText("22,500 Ks").first()).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page).toHaveURL(/\/sales\/\d+$/);
  await expect(
    page
      .getByRole("main")
      .getByRole("heading", { name: /^S-\d{4}-\d{4}$/ }),
  ).toBeVisible();
  await expect(page.getByText("0.50 lb").first()).toBeVisible();
  await expect(page.getByText("22,500 Ks").first()).toBeVisible();
  await expect.poll(() => lotRemaining(request, owner, fixture)).toBe(0);

  expect(errors).toEqual([]);
});
