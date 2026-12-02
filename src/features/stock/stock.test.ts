import { describe, expect, it } from "vitest";

import { OLD_STOCK_THRESHOLD_DAYS } from "./types";
import { EMPTY_GRAND_TOTAL, isStockSummaryResponse, selectStockSummary } from "./utils";

describe("stock helpers", () => {
  it("has correct old stock threshold constant", () => {
    expect(OLD_STOCK_THRESHOLD_DAYS).toBe(30);
  });

  it("old stock threshold is a positive integer", () => {
    expect(OLD_STOCK_THRESHOLD_DAYS).toBeGreaterThan(0);
    expect(Number.isInteger(OLD_STOCK_THRESHOLD_DAYS)).toBe(true);
  });
});

describe("selectStockSummary", () => {
  // The real `/stock/summary` payload: `{ items, grand_total }` (no `summary` key).
  const realResponse = {
    items: [
      {
        rubber_type: {
          id: 1,
          code: "RSS1",
          name_en: "RSS 1",
          name_my: "RSS ၁",
          is_active: true,
          sort_order: 1,
          deleted_at: null,
        },
        remaining_lb: "4.00",
        cost_value: 18000,
        average_cost_per_lb: "4500.00",
        lot_count: 2,
      },
    ],
    grand_total: { remaining_lb: "4.00", cost_value: 18000, lot_count: 2 },
  };

  it("extracts the rows from the real `items` shape the API sends", () => {
    const { summary, grandTotal } = selectStockSummary(realResponse);

    // Would throw "Cannot read properties of undefined (reading 'filter')"
    // if the page read `data.summary` instead of `data.items`.
    expect(summary).toHaveLength(1);
    expect(summary[0].remaining_lb).toBe("4.00");
    expect(grandTotal.cost_value).toBe(18000);
  });

  it("returns empty defaults for a missing response instead of crashing", () => {
    const { summary, grandTotal } = selectStockSummary(undefined);

    expect(summary).toEqual([]);
    expect(grandTotal).toEqual(EMPTY_GRAND_TOTAL);
  });

  it("returns empty defaults for a malformed response (no `items` array)", () => {
    const { summary, grandTotal } = selectStockSummary({ grand_total: {} });

    expect(summary).toEqual([]);
    expect(grandTotal).toEqual(EMPTY_GRAND_TOTAL);
  });

  it("does not accept the legacy `{ summary: [...] }` shape", () => {
    const legacy = { summary: realResponse.items, grand_total: realResponse.grand_total };

    expect(isStockSummaryResponse(legacy)).toBe(false);
    expect(selectStockSummary(legacy).summary).toEqual([]);
  });
});