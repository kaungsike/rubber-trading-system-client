import { describe, expect, it } from "vitest";

import { latestPriceMaps, type LatestPriceItem } from "./hooks";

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
