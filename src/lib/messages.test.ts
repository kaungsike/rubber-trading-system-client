import { describe, expect, it } from "vitest";

import enMessages from "../../messages/en.json";
import myMessages from "../../messages/my.json";

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(
    ([key, nested]) =>
      flattenKeys(nested, prefix ? `${prefix}.${key}` : key),
  );
}

describe("message catalogues", () => {
  it("en and my have identical top-level key sets", () => {
    const enKeys = new Set(flattenKeys(enMessages));
    const myKeys = new Set(flattenKeys(myMessages));

    expect([...myKeys].sort()).toEqual([...enKeys].sort());
  });

  it("help namespace keys are identical between en and my", () => {
    const enHelp = new Set(
      flattenKeys((enMessages as { help?: unknown }).help),
    );
    const myHelp = new Set(
      flattenKeys((myMessages as { help?: unknown }).help),
    );

    expect([...myHelp].sort()).toEqual([...enHelp].sort());
  });

  it("help tooltip keys cover weight, shrinkage and profit", () => {
    const enHelp = (enMessages as { help?: unknown }).help as {
      tooltip?: Record<string, string>;
    };

    expect(enHelp.tooltip).toMatchObject({
      weightOut: expect.any(String),
      weightSold: expect.any(String),
      shrinkage: expect.any(String),
      grossProfit: expect.any(String),
      netProfit: expect.any(String),
    });
  });

  it("no Cyrillic characters in any message catalogue", () => {
    const cyrillicRe = /[\u0400-\u04FF]/;
    for (const [, messages] of Object.entries({ en: enMessages, my: myMessages })) {
      const flat: string[] = [];
      function walk(value: unknown) {
        if (typeof value === "string") flat.push(value);
        else if (value && typeof value === "object" && !Array.isArray(value)) {
          Object.values(value as Record<string, unknown>).forEach(walk);
        }
      }
      walk(messages);
      for (const s of flat) {
        expect(cyrillicRe.test(s)).toBe(false);
      }
    }
  });

  it("U+1031 (MYANMAR VOWEL SIGN E) never appears without a base consonant in my messages", () => {
    const u1031 = "\u1031";
    const myFlat: string[] = [];
    function walk(value: unknown) {
      if (typeof value === "string") myFlat.push(value);
      else if (value && typeof value === "object" && !Array.isArray(value)) {
        Object.values(value as Record<string, unknown>).forEach(walk);
      }
    }
    walk(myMessages);
    // U+1031 must always be preceded by a Myanmar base consonant (U+1000-U+109F)
    // or another combining character that can host a vowel sign.
    const baseConsonantRe = /[\u1000-\u109F\u103E\u103F]/;
    for (const s of myFlat) {
      let idx = s.indexOf(u1031);
      while (idx !== -1) {
        const before = idx > 0 ? s[idx - 1] : "";
        expect(baseConsonantRe.test(before)).toBe(true);
        idx = s.indexOf(u1031, idx + 1);
      }
    }
  });

  it("no my value is written in Latin letters without Myanmar script", () => {
    const myanmarRe = /[\u1000-\u109F]/;
    const latinRe = /[A-Za-z]/;

    // Short allowlist of technical tokens and proper nouns that may stay in
    // Latin letters, each with the reason it is allowed.
    const allowed: { token: string; reason: string }[] = [
      { token: "lb", reason: "pound unit" },
      { token: "Ks", reason: "kyat currency symbol" },
      { token: "MMK", reason: "kyat ISO currency code" },
      { token: "RSS1", reason: "rubber grade code" },
      { token: "RSS2", reason: "rubber grade code" },
      { token: "RSS3", reason: "rubber grade code" },
      { token: "RSS4", reason: "rubber grade code" },
      { token: "RSS5", reason: "rubber grade code" },
      { token: "PDF", reason: "document file format" },
      { token: "CSV", reason: "spreadsheet file format" },
      { token: "A4", reason: "paper size" },
      { token: "80mm", reason: "receipt paper width" },
      { token: "COGS", reason: "accounting acronym for cost of goods sold" },
      { token: "RTS", reason: "application brand acronym" },
      { token: "English", reason: "proper name of the English language" },
    ];

    function stripAllowed(value: string): string {
      let out = value;
      // Drop email addresses and URLs first.
      out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "");
      out = out.replace(/https?:\/\/\S+/g, "");
      out = out.replace(/www\.\S+/g, "");
      for (const { token } of allowed) {
        out = out.split(token).join("");
      }
      // Drop digits, spaces and punctuation; only letters matter here.
      out = out.replace(/[0-9]/g, "");
      out = out.replace(/[\s.,:%/\\\-–—()\[\]{}$€£¥₩]/g, "");
      return out;
    }

    const offenders: { key: string; value: string }[] = [];
    function walk(value: unknown, prefix: string) {
      if (typeof value === "string") {
        if (
          latinRe.test(value) &&
          !myanmarRe.test(value) &&
          latinRe.test(stripAllowed(value))
        ) {
          offenders.push({ key: prefix, value });
        }
      } else if (value && typeof value === "object" && !Array.isArray(value)) {
        for (const [key, nested] of Object.entries(
          value as Record<string, unknown>,
        )) {
          walk(nested, prefix ? `${prefix}.${key}` : key);
        }
      } else if (Array.isArray(value)) {
        value.forEach((nested, index) => walk(nested, `${prefix}[${index}]`));
      }
    }
    walk(myMessages, "");

    const summary = offenders
      .map((o) => `${o.key} = ${JSON.stringify(o.value)}`)
      .join("\n");
    expect(
      offenders,
      `my.json values without Myanmar script (rewrite in Burmese):\n${summary}`,
    ).toEqual([]);
  });
});
