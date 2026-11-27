import { expect, test } from "@playwright/test";

import { login, OWNER_CREDENTIALS, seedFixture } from "./support/api";
import {
  chooseBuyer,
  chooseSelect,
  collectBrowserErrors,
  signIn,
} from "./support/ui";

test("all four allocation modes produce a preview for the selected stock", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  const fixture = await seedFixture(request, owner);
  await signIn(context, page, owner);
  const errors = collectBrowserErrors(page);

  async function startWizard() {
    await page.goto("/sales/new");
    await chooseBuyer(page, fixture.buyer.name);
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }

  async function expectFixtureLine() {
    await expect(
      page.locator("tbody tr", { hasText: fixture.purchase.voucher_no }),
    ).toBeVisible();
  }

  await startWizard();
  await chooseSelect(page, "Allocation mode", "All stock");
  await page.getByLabel("Default sell price (Ks/lb)").fill("5000");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expectFixtureLine();

  await startWizard();
  await chooseSelect(page, "Allocation mode", "Date range");
  await page.getByLabel("Default sell price (Ks/lb)").fill("5000");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expectFixtureLine();

  await startWizard();
  await chooseSelect(page, "Allocation mode", "Rubber type");
  await chooseSelect(page, "Rubber type", fixture.rubberType.name_en);
  await page.getByLabel("Default sell price (Ks/lb)").fill("5000");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expectFixtureLine();

  await startWizard();
  await chooseSelect(page, "Allocation mode", "Manual selection");
  await page.getByLabel("Default sell price (Ks/lb)").fill("5000");
  await page
    .getByPlaceholder("Search lot voucher no.")
    .fill(fixture.purchase.voucher_no);
  await page
    .getByRole("checkbox", {
      name: `Select lot ${fixture.purchase.voucher_no}`,
    })
    .check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expectFixtureLine();

  expect(errors).toEqual([]);
});
