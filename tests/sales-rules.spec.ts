import { expect, test } from "@playwright/test";

import {
  ACCOUNTANT_CREDENTIALS,
  createSale,
  login,
  lotRemaining,
  OWNER_CREDENTIALS,
  seedFixture,
} from "./support/api";
import { chooseSelect, collectBrowserErrors, signIn } from "./support/ui";

test("payment, edit, delete, and role rules are enforced in the UI", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  const accountant = await login(request, ACCOUNTANT_CREDENTIALS);
  const fixture = await seedFixture(request, owner);
  const sale = await createSale(request, owner, fixture, {
    costs: [
      {
        expense_date: fixture.purchaseDate,
        category: "transport",
        amount: 2000,
        note: "Delivery",
      },
    ],
  });
  await signIn(context, page, owner);
  const errors = collectBrowserErrors(page);
  await page.goto(`/sales/${sale.id}`);

  await page.getByRole("button", { name: "Add payment" }).click();
  await page.getByLabel("Amount (Ks)").fill("50000");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(
    page.getByText("The amount cannot exceed the balance.").first(),
  ).toBeVisible();

  await page.getByLabel("Amount (Ks)").fill("10000");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText("12,500 Ks").first()).toBeVisible();

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(
    page.getByText("This sale already has payments."),
  ).toBeVisible();

  await page.goto(`/sales/${sale.id}/edit`);
  await expect(
    page.getByText(
      "Core fields are locked when payments exist. You can still edit the note.",
    ),
  ).toBeVisible();
  await page.getByLabel("Note").fill(`Updated note ${fixture.suffix}`);
  for (let index = 0; index < 3; index += 1) {
    await page
      .getByRole("main")
      .getByRole("button", { name: "Next", exact: true })
      .click();
  }
  await page
    .getByRole("main")
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect(page).toHaveURL(/\/sales\/\d+$/);
  await expect(
    page.getByText(`Updated note ${fixture.suffix}`),
  ).toBeVisible();

  const accountantPage = await context.newPage();
  await signIn(context, accountantPage, accountant);
  await accountantPage.goto(`/sales/${sale.id}`);
  await expect(
    accountantPage.getByRole("button", { name: "Delete", exact: true }),
  ).toHaveCount(0);
  await expect(
    accountantPage.getByRole("button", { name: "Add payment" }),
  ).toBeVisible();

  expect(errors).toEqual([]);
});

test("deleting a sale restores stock and restore consumes it again", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  const fixture = await seedFixture(request, owner);
  const sale = await createSale(request, owner, fixture, {
    costs: [
      {
        expense_date: fixture.purchaseDate,
        category: "transport",
        amount: 2000,
        note: "Delivery",
      },
    ],
  });
  await signIn(context, page, owner);
  await page.goto(`/sales/${sale.id}`);

  await expect(page.getByText("2,000 Ks").first()).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect.poll(() => lotRemaining(request, owner, fixture)).toBe(5);

  await page.goto("/sales");
  await chooseSelect(page, "Deleted", "Deleted");
  await expect(
    page.getByRole("button", { name: `Restore ${sale.voucher_no}` }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: `Restore ${sale.voucher_no}` })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Restore" }).click();
  await expect.poll(() => lotRemaining(request, owner, fixture)).toBe(0);
});
