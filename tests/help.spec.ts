import { expect, test } from "@playwright/test";

import myMessages from "../messages/my.json";

import { login, OWNER_CREDENTIALS } from "./support/api";
import { collectBrowserErrors, signIn } from "./support/ui";

type HelpCatalogue = {
  title: string;
  searchPlaceholder: string;
  sections: Record<string, string>;
};

const myHelp = myMessages.help as HelpCatalogue;
const sectionLabels = Object.values(myHelp.sections);

test.describe("Help guide", () => {
  test("my shows Myanmar headings for all ten sections", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "my");
    const errors = collectBrowserErrors(page);

    await page.goto("/help");

    await expect(
      page.getByRole("main").getByRole("heading", { name: myHelp.title }),
    ).toBeVisible();

    expect(sectionLabels).toHaveLength(10);
    for (const label of sectionLabels) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }

    expect(errors).toEqual([]);
  });

  test("search finds a section by a Myanmar word", async ({
    context,
    page,
    request,
  }) => {
    const owner = await login(request, OWNER_CREDENTIALS);
    await signIn(context, page, owner, "my");

    await page.goto("/help");

    const target = sectionLabels[9];
    const other = sectionLabels[1];

    const search = page.getByRole("searchbox");
    await search.fill(target);

    await expect(page.getByText(target, { exact: true })).toBeVisible();
    await expect(page.getByText(other, { exact: true })).toHaveCount(0);
  });
});