import { expect, test } from "@playwright/test";

import { apiCall, login, OWNER_CREDENTIALS } from "./support/api";
import {
  collectBrowserErrors,
  expectNoHorizontalOverflow,
  signIn,
} from "./support/ui";

type RubberType = {
  id: number | string;
  code: string;
  name_en: string;
  name_my: string | null;
  is_active?: boolean;
};

test.describe("Stage 2: Prices page (read-only)", () => {
  test("loads at 390px and 1280px without horizontal scroll and shows all active rubber types", async ({
    page,
    context,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    const activeTypes = await apiCall<{ items: RubberType[] }>(
      request,
      owner,
      "GET",
      "/rubber-types?is_active=true&per_page=100",
    ).then((data) =>
      data.items.filter((type) => type.is_active !== false),
    );
    expect(activeTypes.length).toBeGreaterThan(0);

    await signIn(context, page, owner, "en");
    const errors = collectBrowserErrors(page);

    // 390px viewport (phone)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/prices");

    await expect(
      page.getByRole("main").getByRole("heading", { name: "Today's prices" }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);

    for (const type of activeTypes) {
      await expect(
        page.getByText(`${type.code} — ${type.name_en}`),
      ).toBeVisible();
    }

    await page.screenshot({
      path: "test-results/prices-390px.png",
      fullPage: true,
    });

    // 1280px viewport (desktop)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/prices");

    await expect(
      page.getByRole("main").getByRole("heading", { name: "Today's prices" }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);

    for (const type of activeTypes) {
      await expect(
        page.getByText(`${type.code} — ${type.name_en}`),
      ).toBeVisible();
    }

    await page.screenshot({
      path: "test-results/prices-1280px.png",
      fullPage: true,
    });

    expect(errors).toEqual([]);
  });
});
