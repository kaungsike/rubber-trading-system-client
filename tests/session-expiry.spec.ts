import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { login, OWNER_CREDENTIALS } from "./support/api";
import { BASE_URL } from "./support/ui";

import enMessages from "../messages/en.json";
import myMessages from "../messages/my.json";

const SESSION_EXPIRED: Record<string, string> = {
  en: (enMessages as { api: { sessionExpired: string } }).api.sessionExpired,
  my: (myMessages as { api: { sessionExpired: string } }).api.sessionExpired,
};

const DASHBOARD_HEADING: Record<string, string> = {
  en: "Dashboard",
  my: "ဒက်ရှ်ဘုတ်",
};

async function signInOwn(
  context: BrowserContext,
  page: Page,
  owner: Awaited<ReturnType<typeof login>>,
  locale: "en" | "my",
) {
  await context.addCookies([
    { name: "NEXT_LOCALE", value: locale, url: BASE_URL },
  ]);
  // Start on the login page (same origin) so localStorage is accessible, then
  // seed a valid session and reload so authStore picks it up.
  await page.goto("/login");
  await page.evaluate(
    ({ token, user }) => {
      window.localStorage.setItem(
        "rts.auth",
        JSON.stringify({ token, user, role: user.role }),
      );
    },
    { token: owner.token, user: owner.user },
  );
  await page.reload();
  await expect(page).toHaveURL("/dashboard");
  await expect(
    page.getByRole("main").getByRole("heading", {
      name: DASHBOARD_HEADING[locale],
    }),
  ).toBeVisible();
}

async function expireSessionAndCheck(page: Page, locale: "en" | "my") {
  // Corrode the stored session so the next API call returns 401.
  await page.evaluate(
    ({ token }) => {
      window.localStorage.setItem(
        "rts.auth",
        JSON.stringify({
          token,
          user: { name: "E2E", email: "e2e@example.com", role: "owner" },
        }),
      );
    },
    { token: "invalid-token" },
  );
  // Reload so authStore re-reads localStorage (no initScript re-applies a
  // valid token), then force a client-fetched page so the invalid token
  // triggers the 401 interceptor.
  await page.reload();
  await page.goto("/sales");

  await expect(page).toHaveURL("/login");

  // The interceptor persists the translated message before the full-page
  // redirect; the login page renders it as a toast.
  await page.waitForLoadState("networkidle");
  await expect(page.locator("body")).toContainText(SESSION_EXPIRED[locale]);
}

test("session expiry redirects to /login with translated message (en)", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  await signInOwn(context, page, owner, "en");
  await expireSessionAndCheck(page, "en");
});

test("session expiry redirects to /login with translated message (my)", async ({
  context,
  page,
  request,
}) => {
  const owner = await login(request, OWNER_CREDENTIALS);
  await signInOwn(context, page, owner, "my");
  await expireSessionAndCheck(page, "my");
});
