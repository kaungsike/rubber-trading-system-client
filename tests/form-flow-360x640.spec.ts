import { expect, test, type Page } from "@playwright/test";

import {
  apiCall,
  login,
  lotRemaining,
  OWNER_CREDENTIALS,
  seedFixture,
  yangonDate,
  type RubberTypeRecord,
} from "./support/api";
import { collectBrowserErrors, signIn } from "./support/ui";

test.use({ viewport: { width: 360, height: 640 } });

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
    // The new Buy screen allows one card per rubber type at today's price,
    // so price a second type today to keep this a two-item purchase.
    const secondType = await apiCall<RubberTypeRecord>(
      request,
      owner,
      "POST",
      "/rubber-types",
      {
        code: `E2E2${fixture.suffix.slice(-8)}`,
        name_en: `RSS2 ${fixture.suffix}`,
        name_my: `RSS2 ${fixture.suffix}`,
        sort_order: 1,
      },
    );
    await apiCall(request, owner, "PUT", "/daily-prices", {
      date: yangonDate(),
      prices: [{ rubber_type_id: secondType.id, price_per_lb: 4000 }],
    });

    await signIn(context, page, owner);
    const errors = collectBrowserErrors(page);

    await page.goto("/purchases/new");
    await expect(
      page.getByRole("main").getByRole("heading", { name: "Buy rubber" }),
    ).toBeVisible();

    await page.getByLabel("Choose a seller").selectOption({
      label: fixture.seller.name,
    });

    await page
      .getByRole("button", { name: new RegExp(fixture.rubberType.code) })
      .click();
    await page.locator("input[id^='buy-weight-']").nth(0).fill("3.00");
    await expect(page.getByText("13,500 Ks").first()).toBeVisible();

    await page
      .getByRole("button", { name: new RegExp(secondType.code) })
      .click();
    await page.locator("input[id^='buy-weight-']").nth(1).fill("2.00");
    await expect(page.getByText("5.00 lb")).toBeVisible();
    await expect(page.getByText("21,500 Ks").first()).toBeVisible();

    await page.getByRole("radio", { name: "Pay part" }).click();
    await page.getByLabel("Amount to pay (Ks)").fill("10000");
    await expect(page.getByText("Remaining 11,500 Ks")).toBeVisible();

    await page.getByRole("button", { name: "Save and print voucher" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(
      `Buy rubber 5.00 lb from ${fixture.seller.name}, total 21,500 Ks, paying 10,000 Ks, remaining 11,500 Ks.`,
    );
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(page.getByRole("heading", { name: "Saved" })).toBeVisible();
    const voucherNo = (
      await page.getByText(/P-\d{4}-\d{4}/).first().textContent()
    )?.trim();
    expect(voucherNo).toMatch(/^P-\d{4}-\d{4}$/);
    await expect(page.getByText(fixture.seller.name).first()).toBeVisible();
    await expect(page.getByText("21,500 Ks")).toBeVisible();
    await expect(page.getByText("10,000 Ks")).toBeVisible();
    await expect(page.getByText("11,500 Ks")).toBeVisible();

    await page.getByRole("button", { name: "Print voucher" }).click();
    await expect(page).toHaveURL(/\/purchases\/\d+\/print$/);
    await expect(page.getByText(voucherNo ?? "").first()).toBeVisible();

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
