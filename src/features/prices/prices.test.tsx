import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { latestPriceMaps, type LatestPriceItem } from "./hooks";
import {
  applyPreviousPrices,
  priceNeedsConfirmation,
  shouldShowSavedBanner,
  validatePriceInput,
  type PriceRowLike,
  type PriceValidationMessages,
} from "./validation";

const TODAY = "2026-12-10";

function item(
  overrides: Partial<LatestPriceItem> & Pick<LatestPriceItem, "rubber_type_id">,
): LatestPriceItem {
  return {
    code: `RSS${overrides.rubber_type_id}`,
    name_en: `RSS ${overrides.rubber_type_id}`,
    name_my: `Rubber ${overrides.rubber_type_id}`,
    price_date: TODAY,
    price_per_lb: 4500,
    note: null,
    ...overrides,
  };
}

describe("latestPriceMaps", () => {
  it("keys prices by string rubber type id", () => {
    const { pricesByType } = latestPriceMaps(
      [item({ rubber_type_id: 1 }), item({ rubber_type_id: "2" })],
      TODAY,
    );

    expect(pricesByType.get("1")?.price_per_lb).toBe(4500);
    expect(pricesByType.get("2")?.code).toBe("RSS2");
    expect(pricesByType.size).toBe(2);
  });

  it("marks a type with no price at all as missing today", () => {
    const { missingTypes } = latestPriceMaps(
      [item({ rubber_type_id: 2, price_date: null, price_per_lb: null })],
      TODAY,
    );

    expect(missingTypes).toEqual([{ id: "2", name: "Rubber 2" }]);
  });

  it("marks a type whose latest price is from before today as missing today, with that price as previous", () => {
    const { missingTypes, previousPrices } = latestPriceMaps(
      [
        item({
          rubber_type_id: 3,
          price_date: "2026-12-09",
          price_per_lb: 4400,
        }),
      ],
      TODAY,
    );

    expect(missingTypes).toEqual([{ id: "3", name: "Rubber 3" }]);
    expect(previousPrices.get("3")).toEqual({
      price: 4400,
      date: "2026-12-09",
    });
  });

  it("does not mark today's price as missing or previous", () => {
    const { missingTypes, previousPrices } = latestPriceMaps(
      [item({ rubber_type_id: 1 })],
      TODAY,
    );

    expect(missingTypes).toEqual([]);
    expect(previousPrices.has("1")).toBe(false);
    expect(previousPrices.get("1")).toBeUndefined();
  });

  it("returns empty maps for undefined items", () => {
    const { pricesByType, missingTypes, previousPrices } = latestPriceMaps(
      undefined,
      TODAY,
    );

    expect(pricesByType.size).toBe(0);
    expect(missingTypes).toEqual([]);
    expect(previousPrices.size).toBe(0);
  });
});

const MESSAGES: PriceValidationMessages = {
  required: "REQUIRED",
  positive: "POSITIVE",
  number: "NUMBER",
  warn30Percent: "WARN30",
};

describe("validatePriceInput", () => {
  it("rejects empty input as required", () => {
    expect(validatePriceInput("", null, MESSAGES).error).toBe("REQUIRED");
    expect(validatePriceInput("   ", null, MESSAGES).error).toBe("REQUIRED");
  });

  it("rejects zero as required", () => {
    expect(validatePriceInput("0", null, MESSAGES).error).toBe("REQUIRED");
  });

  it("rejects negative numbers as positive-only", () => {
    expect(validatePriceInput("-5", null, MESSAGES).error).toBe("POSITIVE");
  });

  it("rejects non-numbers as numbers-only", () => {
    expect(validatePriceInput("abc", null, MESSAGES).error).toBe("NUMBER");
    expect(validatePriceInput("4,5x0", null, MESSAGES).error).toBe("NUMBER");
  });

  it("accepts a plain price with commas and no confirmation when unchanged from previous", () => {
    const result = validatePriceInput("4,500", 4500, MESSAGES);
    expect(result).toEqual({
      error: null,
      warning: null,
      needsConfirmation: false,
    });
  });

  it("asks for confirmation above a 30% change from the previous price", () => {
    expect(priceNeedsConfirmation(6000, 4500)).toBe(true);
    const result = validatePriceInput("6,000", 4500, MESSAGES);
    expect(result.error).toBeNull();
    expect(result.warning).toBe("WARN30");
    expect(result.needsConfirmation).toBe(true);
  });

  it("does not ask for confirmation at exactly 30% or below", () => {
    expect(priceNeedsConfirmation(5850, 4500)).toBe(false);
    expect(priceNeedsConfirmation(5000, 4500)).toBe(false);
    expect(validatePriceInput("5,000", 4500, MESSAGES).needsConfirmation).toBe(
      false,
    );
  });

  it("suppresses the warning while first typing into an empty row", () => {
    const result = validatePriceInput("9,000", 4500, MESSAGES, {
      suppressWarning: true,
    });
    expect(result.warning).toBeNull();
    expect(result.needsConfirmation).toBe(false);
  });

  it("never asks for confirmation without a previous price", () => {
    expect(priceNeedsConfirmation(99999, null)).toBe(false);
    expect(validatePriceInput("99,999", null, MESSAGES).warning).toBeNull();
  });
});

describe("applyPreviousPrices (same as yesterday)", () => {
  const row = (overrides: Partial<PriceRowLike>): PriceRowLike => ({
    currentPrice: null,
    previousPrice: 4400,
    inputValue: "",
    hasChanged: false,
    error: "REQUIRED",
    warning: null,
    ...overrides,
  });

  it("fills missing rows from the previous price without touching priced rows", () => {
    const rows = [
      row({}),
      row({ currentPrice: 4500, previousPrice: 4300, inputValue: "4,500" }),
      row({ previousPrice: null }),
    ];
    const result = applyPreviousPrices(rows, (value) =>
      value.toLocaleString("en-US"),
    );

    expect(result[0].inputValue).toBe("4,400");
    expect(result[0].hasChanged).toBe(true);
    expect(result[0].error).toBeNull();
    expect(result[1]).toBe(rows[1]);
    expect(result[2]).toBe(rows[2]);
  });
});

describe("saved success banner", () => {
  it("shows only after a successful save (gate for the Buy rubber / Home buttons)", () => {
    expect(shouldShowSavedBanner("success", true)).toBe(true);
    expect(shouldShowSavedBanner("success", false)).toBe(false);
    expect(shouldShowSavedBanner("idle", true)).toBe(false);
    expect(shouldShowSavedBanner("error", true)).toBe(false);
  });
});

describe("prices translation keys", () => {
  const load = (file: string) =>
    JSON.parse(
      readFileSync(path.join(__dirname, "../../../messages", file), "utf8"),
    ) as { prices: Record<string, unknown>; common: Record<string, string> };
  const en = load("en.json");
  const my = load("my.json");

  const KEYS = [
    "title",
    "subtitle",
    "sameAsYesterday",
    "sameAsYesterdayDisabled",
    "previousPriceLabel",
    "save",
    "saving",
    "saved",
    "saveFailed",
    "goToBuy",
    "goHome",
    "alreadySet",
    "readOnly",
    "warn30Percent",
    "confirmLargeChange",
    "missingPriceMessage",
    "missingPriceTitle",
    "saveRetry",
  ] as const;

  it("exists in both en and my", () => {
    for (const key of KEYS) {
      expect(en.prices[key], `en prices.${key}`).toEqual(expect.any(String));
      expect(my.prices[key], `my prices.${key}`).toEqual(expect.any(String));
    }
    for (const key of ["validation.required", "validation.positive", "validation.number"]) {
      const enValue = key
        .split(".")
        .reduce<unknown>((acc, part) => (acc as Record<string, unknown>)?.[part], en.prices);
      const myValue = key
        .split(".")
        .reduce<unknown>((acc, part) => (acc as Record<string, unknown>)?.[part], my.prices);
      expect(enValue, `en prices.${key}`).toEqual(expect.any(String));
      expect(myValue, `my prices.${key}`).toEqual(expect.any(String));
    }
    expect(en.prices.goToBuy).toBe("Buy rubber");
    expect(en.prices.goHome).toBe("Home");
  });

  it("my strings contain Myanmar script and no replacement characters", () => {
    const myanmar = /[\u1000-\uAF9F]/;
    for (const key of KEYS) {
      const value = my.prices[key] as string;
      expect(value, `my prices.${key}`).toMatch(myanmar);
      expect(value, `my prices.${key}`).not.toContain("\uFFFD");
    }
    for (const value of Object.values(
      my.prices.validation as Record<string, string>,
    )) {
      expect(value).toMatch(myanmar);
      expect(value).not.toContain("\uFFFD");
    }
  });
});
