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

    // Keys that are format strings/placeholders expected to contain Latin chars
    const allowedKeys = new Set([
      "home.dateFormat",
    ]);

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
          latinRe.test(stripAllowed(value)) &&
          !allowedKeys.has(prefix)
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

  it("no my value has corrupted or mis-ordered Myanmar text", () => {
    const baseRe = /[\u1000-\u1021\u1023-\u1029\u1040-\u1049]/;
    const marksRe =
      /[\u102B-\u1035\u1036-\u1038\u103A-\u103E\u1056-\u1059\u105E-\u1060\u1062-\u1064\u1067-\u106D\u1071-\u1074\u1082\u108D\u109A-\u109C\u109E-\u109F]/;
    const medialRe = /[\u103B-\u103E]/;
    const vowelRe = /[\u102B-\u1032\u1036-\u1038\u1056-\u1059]/;

    const isPua = (c: number) =>
      (c >= 0xe000 && c <= 0xf8ff) ||
      (c >= 0xf0000 && c <= 0xffffd) ||
      (c >= 0x100000 && c <= 0x10fffd);
    const isCtrl = (c: number) =>
      c !== 0x09 &&
      c !== 0x0a &&
      c !== 0x0d &&
      ((c >= 0x00 && c <= 0x1f) || (c >= 0x7f && c <= 0x9f));
    const isZw = (c: number) =>
      c === 0x200b ||
      c === 0x200c ||
      c === 0x200d ||
      c === 0x2060 ||
      c === 0xfeff;

    const problems: string[] = [];
    function check(key: string, value: string) {
      if (value.includes("\uFFFD")) problems.push(`${key}: U+FFFD`);
      for (let i = 0; i < value.length; i++) {
        const c = value.codePointAt(i)!;
        if (c > 0xffff) i++;
        if (isCtrl(c)) { problems.push(`${key}: control U+${c.toString(16)}`); break; }
        if (isZw(c)) { problems.push(`${key}: zero-width U+${c.toString(16)}`); break; }
        if (isPua(c)) { problems.push(`${key}: private-use U+${c.toString(16)}`); break; }
      }
      for (let i = 0; i < value.length; i++) {
        if (marksRe.test(value[i])) {
          let j = i - 1;
          while (j >= 0 && marksRe.test(value[j])) j--;
          if (!baseRe.test(j >= 0 ? value[j] : "")) {
            problems.push(`${key}: mark U+${value.codePointAt(i)!.toString(16)} without base`);
          }
        }
      }
      for (let k = 0; k < value.length; k++) {
        if (medialRe.test(value[k])) {
          let j = k - 1;
          while (j >= 0 && !baseRe.test(value[j]) && !vowelRe.test(value[j]) && !medialRe.test(value[j])) j--;
          if (j >= 0 && vowelRe.test(value[j])) {
            problems.push(`${key}: medial U+${value.codePointAt(k)!.toString(16)} after vowel`);
          }
        }
      }
    }
    function walk(value: unknown, prefix: string) {
      if (typeof value === "string") check(prefix, value);
      else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${prefix}[${i}]`));
      else if (value && typeof value === "object") {
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
          walk(v, prefix ? `${prefix}.${k}` : k);
        }
      }
    }
    walk(myMessages, "");

    expect(problems, `corrupted my.json values:\n${problems.join("\n")}`).toEqual([]);
  });

  it("glossary: no banned variant spelling remains in my.json", () => {
    // Each entry is a known variant that the glossary replaced with one spelling.
    const banned = [
      "ဘောက်ချာ",
      "ရောင်းသူ",
      "ဝယ်သူ",
      "လက်ကျန်ပစ္စည်း",
      "အသုတ်",
      "စတော့မှ ထုတ်သည့်အလေးချိန်",
      "ရောင်းရသည့်အလေးချိန်",
      "ရောင်းချသည့် အလေးချိန်",
      "ထုတ်ယူသည့် အလေးချိန်",
      "ထွက်နှင့်",
      "ရောင်းချနှင့်",
      "အလေးချိန်လျော့မှု",
      "ဆင်းသက်မှု",
      "ရော်ဘာအမျိုးအစား",
      "အသားတင် အမြတ်",
      "အမြတ်စုစုပေါင်း",
      "စုစုပေါင်း အမြတ်",
      "အသုံးစရိတ်",
      "ပေးငွေ",
    ];

    // Keys that intentionally use plain-language terms (Stage 1 Home page)
    // The glossary uses formal terms (e.g., ရောင်းချသူ) but Home uses
    // plain language (ရောင်းသူ) per the Stage 1 redesign requirements.
    const allowedKeys = new Set([
      "home.sellersOwed.seller",
      "home.sellersOwed.title",
      "more.items.balances",
      "more.items.sellers",
      // Stage 3 Buy page uses the plain-language seller term per spec,
      // matching the Stage 1 Home page exception above.
      "buy.sellerSection",
      "buy.selectSeller",
      "buy.newSeller",
      "buy.newSellerTitle",
      "buy.sellerNameRequired",
      "buy.createSeller",
      "buy.newSellerFailed",
      "buy.seller",
      "buy.validationSeller",
      "buy.apiSeller",
      "buy.buyAgainSameSeller",
      // Stage 4 pay-sellers search box uses the same plain-language term.
      "paySellers.searchPlaceholder",
    ]);

    const found: string[] = [];
    function walk(value: unknown, prefix: string) {
      if (typeof value === "string") {
        for (const variant of banned) {
          if (value.includes(variant) && !allowedKeys.has(prefix)) {
            found.push(`${prefix}: ${variant}`);
          }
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

    expect(found, `banned variant spellings still present: ${found.join(", ")}`).toEqual([]);
  });
});
