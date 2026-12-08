import { expect, test } from "@playwright/test";

import { login, OWNER_CREDENTIALS } from "./support/api";
import { signIn } from "./support/ui";

test.describe("Stage 1: Home page and navigation", () => {
  test("Home loads, Buy button works, More lists destinations", async ({
    page,
    context,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "en");

    // 390px viewport (phone)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    // Buy button reaches purchase page (main content button, not bottom nav)
    await page.getByRole("main").getByRole("link", { name: /Buy/ }).click();
    await expect(page).toHaveURL(/\/purchases\/new/);

    // Go back to home
    await page.goto("/");

    // Wait for bottom nav to hydrate (bottom nav link, not sidebar)
    await page.waitForSelector("nav[data-app-chrome].fixed a[href='/more']", { timeout: 10000 });

    // More page lists all old destinations (click bottom nav link)
    await page.getByRole("navigation").getByRole("link", { name: /More/ }).click();
    await expect(page).toHaveURL("/more");

    const moreSections = [
      "Selling",
      "Stock",
      "Owed / Received",
      "Expenses",
      "Reports",
      "Sellers / Buyers",
      "Staff",
      "Settings",
      "Help",
      "Account",
    ];

    for (const section of moreSections) {
      await expect(page.getByRole("heading", { name: section })).toBeVisible();
    }

    // Check key destinations load without error (sample a few)
    const keyLinks = [
      { name: "Sales", href: "/sales" },
      { name: "Stock", href: "/stock" },
      { name: "Reports", href: "/reports" },
    ];

    for (const link of keyLinks) {
      await page.goto("/more");
      await page.getByRole("link", { name: link.name }).click();
      await expect(page).toHaveURL(link.href);
      await expect(page.locator("main")).toBeVisible();
    }

    // Screenshot at 390px
    await page.goto("/");
    await page.screenshot({ path: "test-results/home-390px.png", fullPage: true });

    // 1280px viewport (desktop)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.screenshot({ path: "test-results/home-1280px.png", fullPage: true });
  });
});