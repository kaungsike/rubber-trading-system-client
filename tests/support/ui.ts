import { expect, type BrowserContext, type Page } from "@playwright/test";

import type { Session } from "./api";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export async function signIn(
  context: BrowserContext,
  page: Page,
  session: Session,
  locale: "en" | "my" = "en",
) {
  await context.addCookies([
    {
      name: "NEXT_LOCALE",
      value: locale,
      url: BASE_URL,
    },
  ]);
  await page.addInitScript(
    ({ token, user }) => {
      window.localStorage.setItem(
        "rts.auth",
        JSON.stringify({ token, user, role: user.role }),
      );
    },
    { token: session.token, user: session.user },
  );
  await page.goto("/dashboard");
  await expect(
    page.getByRole("main").getByRole("heading", {
      name: locale === "en" ? "Dashboard" : "ဒက်ရှ်ဘုတ်",
    }),
  ).toBeVisible();
}

export async function chooseSelect(
  page: Page,
  label: string,
  option: string,
) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).click();
}

export async function chooseBuyer(page: Page, buyerName: string) {
  await page.getByRole("combobox", { name: "Buyer" }).first().click();
  await page.getByPlaceholder("Search buyers...").fill(buyerName);
  await page.getByRole("option", { name: buyerName }).click();
}

export async function expectNoHorizontalOverflow(page: Page) {
  const size = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));

  expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth + 1);
}

export function collectBrowserErrors(page: Page): string[] {
  const errors: string[] = [];

  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    const text = message.text();

    // Browsers log every 4xx response here, including API errors the UI
    // intentionally handles and displays to the user.
    if (
      message.type() === "error" &&
      !text.startsWith("Failed to load resource:")
    ) {
      errors.push(text);
    }
  });

  return errors;
}
