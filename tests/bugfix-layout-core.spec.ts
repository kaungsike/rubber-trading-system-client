import { expect, test, type Locator, type Page } from "@playwright/test";

import { login, OWNER_CREDENTIALS } from "./support/api";
import { signIn } from "./support/ui";

const PAGES = [
  "/",
  "/sales",
  "/stock",
  "/reports",
  "/expenses",
  "/sellers",
  "/buyers",
  "/settings",
  "/help",
  "/purchases",
  "/purchases/new",
  "/prices",
  "/pay-sellers",
  "/more",
];

const WIDTHS = [390, 768, 1280];

async function measureSuffixOverlap(input: Locator) {
  return input.evaluate((el) => {
    const node = el as HTMLInputElement;
    const wrapper = node.closest("[data-unit-input]");
    const suffix = wrapper?.querySelector("[data-unit-suffix]");
    if (!suffix) throw new Error("no unit suffix found for input");
    const style = getComputedStyle(node);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas context");
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const text = node.value || node.placeholder;
    const textWidth = ctx.measureText(text).width;
    const rect = node.getBoundingClientRect();
    const suffixRect = suffix.getBoundingClientRect();
    const paddingLeft = parseFloat(style.paddingLeft);
    const paddingRight = parseFloat(style.paddingRight);
    const borderLeft = parseFloat(style.borderLeftWidth);
    const borderRight = parseFloat(style.borderRightWidth);
    let textRight: number;
    if (style.textAlign === "right") {
      textRight = rect.right - borderRight - paddingRight;
    } else {
      textRight = rect.left + borderLeft + paddingLeft + textWidth;
    }
    return {
      overlap: textRight - suffixRect.left,
      text,
      suffixText: suffix.textContent ?? "",
    };
  });
}

async function expectPageInsets(page: Page, label: string) {
  const m = await page.evaluate(() => {
    const main = document.querySelector("main");
    const wrapper = main?.firstElementChild as HTMLElement | null;
    const root = wrapper?.firstElementChild as HTMLElement | null;
    const mainRect = main?.getBoundingClientRect();
    const rootRect = root?.getBoundingClientRect();
    const wrapStyle = wrapper ? getComputedStyle(wrapper) : null;
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      mainLeft: mainRect?.left ?? -1,
      rootLeft: rootRect?.left ?? -1,
      rootRight: rootRect?.right ?? -1,
      paddingLeft: wrapStyle ? parseFloat(wrapStyle.paddingLeft) : 0,
      paddingRight: wrapStyle ? parseFloat(wrapStyle.paddingRight) : 0,
    };
  });
  expect(m.scrollWidth, `${label} document scrollWidth`).toBeLessThanOrEqual(
    m.innerWidth + 1,
  );
  expect(m.paddingLeft, `${label} wrapper padding-left`).toBeGreaterThanOrEqual(16);
  expect(m.paddingRight, `${label} wrapper padding-right`).toBeGreaterThanOrEqual(16);
  expect(m.rootLeft, `${label} content left inset`).toBeGreaterThanOrEqual(
    m.mainLeft + m.paddingLeft - 1,
  );
  expect(m.rootRight, `${label} content right inset`).toBeLessThanOrEqual(
    m.innerWidth - m.paddingRight + 1,
  );
}

test.describe("Bugfix layout: unit suffixes, page margins, chrome", () => {
  test("typed digits never overlap the Ks/lb suffix on Prices, Buy and Pay (390 + 1280)", async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(300_000);
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "en");

    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });

      await page.goto("/prices");
      const priceInput = page.locator('input[id^="price-"]').first();
      await expect(priceInput).toBeVisible();
      await priceInput.fill("1234567");
      const priceOverlap = await measureSuffixOverlap(priceInput);
      expect(priceOverlap.suffixText).toBe("Ks");
      expect(priceOverlap.overlap, `prices @${width}`).toBeLessThanOrEqual(0.5);
      if (width === 1280) {
        await page.screenshot({ path: "test-results/bugfix-prices-1280.png" });
      } else {
        await page.screenshot({ path: "test-results/bugfix-prices-390.png" });
      }

      await page.goto("/purchases/new");
      await page.getByRole("button", { name: /RSS ?1/ }).first().click();
      const weightInput = page.locator('input[id^="buy-weight-"]').first();
      await expect(weightInput).toBeVisible();
      await weightInput.fill("1234567");
      const weightOverlap = await measureSuffixOverlap(weightInput);
      expect(weightOverlap.suffixText).toBe("lb");
      expect(weightOverlap.overlap, `buy weight @${width}`).toBeLessThanOrEqual(0.5);

      await page.getByRole("radio", { name: "Pay part" }).click();
      const partialInput = page.locator("#buy-partial");
      await expect(partialInput).toBeVisible();
      await partialInput.fill("1234567");
      const partialOverlap = await measureSuffixOverlap(partialInput);
      expect(partialOverlap.suffixText).toBe("Ks");
      expect(partialOverlap.overlap, `buy partial @${width}`).toBeLessThanOrEqual(0.5);

      await page.goto("/pay-sellers");
      await expect(
        page.getByRole("main").getByRole("heading", { name: "Money I owe sellers" }),
      ).toBeVisible();
      const payLink = page
        .getByRole("main")
        .getByRole("link", { name: /Pay/ })
        .first();
      await payLink.click();
      await expect(page.getByText("Pay all")).toBeVisible();
      await page.evaluate(() => {
        const labels = document.querySelectorAll('label input[type="radio"]');
        for (const radio of Array.from(labels)) {
          if (radio.parentElement?.textContent?.includes("Pay part")) {
            radio.parentElement.click();
            return;
          }
        }
        throw new Error("Pay part label not found");
      });
      const payAmount = page.getByRole("textbox", { name: "Amount (Ks)" });
      await expect(payAmount).toBeVisible();
      await payAmount.fill("1234567");
      const payOverlap = await measureSuffixOverlap(payAmount);
      expect(payOverlap.suffixText).toBe("Ks");
      expect(payOverlap.overlap, `pay amount @${width}`).toBeLessThanOrEqual(0.5);
    }
  });

  for (const locale of ["en", "my"] as const) {
    test(`every page has side margins and no page-level overflow (${locale}, 390/768/1280 + screenshots)`, async ({
      page,
      context,
      request,
    }) => {
      test.setTimeout(600_000);
      const owner = await login(request, OWNER_CREDENTIALS);
      await signIn(context, page, owner, locale);

      const screenshotPages: Record<string, string> = {
        "/prices": "prices",
        "/sales": "sales",
        "/stock": "stock",
        "/reports": "reports",
        "/sellers": "sellers",
        "/settings": "settings",
      };

      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of PAGES) {
          await page.goto(path, { waitUntil: "commit" });
          await page.waitForLoadState("networkidle").catch(() => {});
          await expect(page.locator("main")).toBeVisible();
          await page.waitForTimeout(500);
          await expectPageInsets(page, `${locale} ${path} @${width}`);
          const shotName = screenshotPages[path];
          if (shotName && (width === 390 || width === 1280)) {
            await page.screenshot({
              path: `test-results/bugfix-${shotName}-${width}.png`,
            });
          }
        }
      }
    });
  }

  test("sidebar brand shows the system name and grouped list has no duplicate Pay link or single-item headings", async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(180_000);
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "en");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");

    const sidebar = page.locator("aside");
    await expect(sidebar).toBeVisible();
    await expect(sidebar.getByText("Rubber Trading System")).toBeVisible();

    const brand = sidebar.locator('a[href="/"]').first();
    await expect(brand).toContainText("Rubber Trading System");

    const payLinks = sidebar.locator('a[href="/pay-sellers"]');
    await expect(payLinks).toHaveCount(1);

    // Single-item sections render no heading; multi-item sections keep theirs.
    await expect(sidebar.getByText("Selling", { exact: true })).toHaveCount(0);
    await expect(sidebar.getByText("Stock", { exact: true }).first()).toBeVisible();
    await expect(sidebar.getByText("Sellers / Buyers")).toBeVisible();
  });

  test("voucher print pages keep screen margins for toolbar and preview (390 + 1280)", async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(300_000);
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "en");

    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/purchases/1/print", "/sales/1/print"]) {
        await page.goto(path, { waitUntil: "commit" });
        await expect(page.locator("article.print-area")).toBeVisible();
        await page.waitForLoadState("networkidle").catch(() => {});

        const m = await page.evaluate(() => {
          const main = document.querySelector("main");
          const mainLeft = main?.getBoundingClientRect().left ?? 0;
          const toolbar = document.querySelector(".no-print");
          const firstButton = toolbar?.querySelector("a,button");
          const article = document.querySelector("article.print-area");
          const hint = Array.from(toolbar?.querySelectorAll("p") ?? []).find(
            (p) => (p.textContent ?? "").length > 20,
          );
          const rect = (el: Element | null | undefined) =>
            el?.getBoundingClientRect() ?? null;
          return {
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            mainLeft,
            buttonLeft: rect(firstButton)?.left ?? -1,
            articleLeft: rect(article)?.left ?? -1,
            hintRight: rect(hint)?.right ?? -1,
            hintLeft: rect(hint)?.left ?? -1,
          };
        });

        expect(
          m.scrollWidth,
          `${path} @${width} document scrollWidth`,
        ).toBeLessThanOrEqual(m.innerWidth + 1);
        expect(m.buttonLeft, `${path} @${width} toolbar inset`).toBeGreaterThanOrEqual(
          m.mainLeft + 15,
        );
        expect(m.articleLeft, `${path} @${width} preview inset`).toBeGreaterThanOrEqual(
          m.mainLeft + 15,
        );
        expect(m.hintRight, `${path} @${width} hint inside viewport`).toBeLessThanOrEqual(
          m.innerWidth - 1,
        );
        expect(m.hintLeft).toBeGreaterThanOrEqual(m.mainLeft + 15);
      }
    }
  });

  test("Prices date has no English ordinal in Myanmar mode", async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(180_000);
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "my");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/prices");
    await expect(page.locator('input[id^="price-"]').first()).toBeVisible();

    const headerText = await page
      .locator("main h1")
      .locator("xpath=following-sibling::p[1]")
      .textContent();
    expect(headerText ?? "").not.toMatch(/\b\d+(st|nd|rd|th)\b/);
    expect(headerText ?? "").not.toContain("December");
    expect(headerText ?? "").toContain("ဒီဇင်ဘာ");
  });
});
