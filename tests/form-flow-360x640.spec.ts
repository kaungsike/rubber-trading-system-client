import { expect, test, type Page } from "@playwright/test";

import { login, lotRemaining, OWNER_CREDENTIALS, seedFixture } from "./support/api";
import { collectBrowserErrors, signIn } from "./support/ui";

test.use({ viewport: { width: 360, height: 640 } });

async function selectComboboxOption(page: Page, comboboxName: string, optionName: string) {
  await page.getByLabel(new RegExp(comboboxName, "i")).click({ force: true });
  await page.waitForTimeout(600);
  const option = page.getByRole("option", { name: optionName }).first();
  if ((await option.count()) > 0 && (await option.isVisible())) {
    await option.click({ force: true });
  } else {
    await page.getByRole("option").first().click({ force: true });
  }
  await page.waitForTimeout(300);
}

async function chooseBuyerMobile(page: Page, buyerName: string) {
  await page.getByRole("combobox", { name: "Buyer" }).first().click({ force: true });
  await page.waitForTimeout(200);
  await page.getByPlaceholder("Search buyers...").fill(buyerName);
  await page.waitForTimeout(200);
  await page.getByRole("option", { name: buyerName }).first().click({ force: true });
}

async function clickNext(page: Page) {
  await page.locator('button:has-text("Next")').last().scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === "Next" && !b.disabled);
    btn?.click();
  });
}

test.describe("360x640 form flow", () => {
  test("purchase: 2 items + initial payment on small phone", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    const fixture = await seedFixture(request, owner, { weight: "5.00", price: 4500 });
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/purchases/new");

    await page.getByRole("combobox", { name: /seller/i }).click({ force: true });
    await page.waitForTimeout(200);
    await page.getByPlaceholder(/search sellers?/i).fill(fixture.seller.name);
    await page.waitForTimeout(200);
    await page.getByRole("option", { name: fixture.seller.name }).first().click({ force: true });

    await selectComboboxOption(page, "Rubber type 1", fixture.rubberType.name_en);
    const weight0 = page.locator('input[data-purchase-cell="0-weight"]');
    await weight0.fill("3.00");
    const price0 = page.locator('input[data-purchase-cell="0-price"]');
    await price0.fill("4000");

    await page.getByRole("button", { name: /add item/i }).click({ force: true });
    await page.waitForTimeout(400);
    await selectComboboxOption(page, "Rubber type 2", fixture.rubberType.name_en);
    const weight1 = page.locator('input[data-purchase-cell="1-weight"]');
    await weight1.fill("2.00");
    const price1 = page.locator('input[data-purchase-cell="1-price"]');
    await price1.fill("5000");

    await page.getByLabel(/add payment/i).click({ force: true });
    const paymentAmount = page.getByLabel("Amount (Ks)");
    await paymentAmount.fill("10000");

    await page.getByRole("button", { name: /submit|save purchase/i }).click({ force: true });

    await expect(page).toHaveURL(/\/purchases\/\d+$/);
    await expect(
      page.getByRole("main").getByRole("heading", { name: /^P-\d{4}-\d{4}$/ }),
    ).toBeVisible();
    await expect(page.getByText("5.00 lb").first()).toBeVisible();
    await expect(page.getByText("22,000 Ks").first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("sale: 4-step wizard on small phone", async ({ context, page, request }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    const fixture = await seedFixture(request, owner);
    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/sales/new");

    // Step 1: buyer
    await chooseBuyerMobile(page, fixture.buyer.name);
    await clickNext(page);
    await page.waitForTimeout(500);
    await expect(page.getByLabel("Allocation mode")).toBeVisible();

    // Step 2: allocation mode - switch to manual, select lots
    await page.getByLabel("Allocation mode").click({ force: true });
    await page.waitForTimeout(300);
    await page.getByRole("option", { name: "Manual" }).first().click({ force: true });
    await page.waitForTimeout(300);
    await page.getByLabel("Default sell price (Ks/lb)").fill("5000");
    await page.waitForTimeout(300);

    // Select lots from the stock lots table - search by voucher no so our lot
    // appears in the stockLots data, then select it
    await page.getByLabel("Search").fill(fixture.purchase.voucher_no);
    await page.waitForTimeout(1000);
    await page
      .locator('tbody tr')
      .filter({ hasText: fixture.purchase.voucher_no })
      .locator('input[type="checkbox"]')
      .click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: weight sold
    await clickNext(page);
    await page.waitForTimeout(1000);

    const line = page.locator("tbody tr", {
      hasText: fixture.purchase.voucher_no,
    });
    await expect(line).toBeVisible();
    const inputs = line.locator("input");
    await inputs.nth(0).fill("4.50");
    await inputs.nth(1).fill("4.50");
    await page.waitForTimeout(300);
    await clickNext(page);
    await page.waitForTimeout(1000);

    // Step 4: review + save
    await expect(page.getByText("4.50 lb").first()).toBeVisible();
    await expect(page.getByText("22,500 Ks").first()).toBeVisible();
    await page.getByRole("button", { name: /save/i }).last().click({ force: true });
    await page.waitForTimeout(1000);

    await expect(page).toHaveURL(/\/sales\/\d+$/);
    await expect(
      page
        .getByRole("main")
        .getByRole("heading", { name: /^S-\d{4}-\d{4}$/ }),
    ).toBeVisible();
    await expect(page.getByText("22,500 Ks").first()).toBeVisible();
    await expect.poll(() => lotRemaining(request, owner, fixture)).toBe(0.5);

    expect(errors).toEqual([]);
  });
});
