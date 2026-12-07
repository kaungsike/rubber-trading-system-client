import { expect, test } from "@playwright/test";

import { login, OWNER_CREDENTIALS } from "./support/api";
import { signIn } from "./support/ui";

// Verifies the self-hosted font stacks:
// - Myanmar UI renders with Padauk first and Padauk is actually loaded.
// - English UI keeps Inter.
// - No request is ever made to a Google Fonts host.
test.describe("self-hosted fonts", () => {
  for (const locale of ["en", "my"] as const) {
    test(`${locale}: body font stack and no Google Fonts request`, async ({
      context,
      page,
      request,
    }) => {
      const googleFontRequests: string[] = [];
      page.on("request", (req) => {
        const url = req.url();
        if (
          url.includes("fonts.googleapis.com") ||
          url.includes("fonts.gstatic.com")
        ) {
          googleFontRequests.push(url);
        }
      });

      const owner = await login(request, OWNER_CREDENTIALS);
      await signIn(context, page, owner, locale);

      // Wait until the used fonts are loaded before inspecting them.
      await page.evaluate(() => document.fonts.ready);

      const firstFamily = await page.evaluate(() => {
        const stack = getComputedStyle(document.body).fontFamily;
        return stack.split(",")[0].trim().replace(/^["']|["']$/g, "");
      });

      if (locale === "my") {
        expect(firstFamily.toLowerCase()).toBe("padauk");

        const padauk = await page.evaluate(() => {
          const hasFace = Array.from(document.fonts).some(
            (font) =>
              font.family.replace(/["']/g, "").toLowerCase() === "padauk",
          );
          const checkLoaded = document.fonts.check("12px padauk", "မြန်မာ");
          return { hasFace, checkLoaded };
        });
        expect(padauk.hasFace).toBe(true);
        expect(padauk.checkLoaded).toBe(true);
      } else {
        expect(firstFamily.toLowerCase()).toBe("inter");
      }

      expect(googleFontRequests).toEqual([]);
    });
  }
});