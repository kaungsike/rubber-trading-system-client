import { describe, expect, it } from "vitest";

import {
  hasSamePriceForRubberType,
  isWeightSoldValid,
  setPriceForRubberType,
  type SaleLineDraft,
} from "./allocation";
import { computeSaleLineTotals, computeSaleTotals } from "./profit";
import { saleFormSchema, type SaleFormValues } from "./schemas";

const messages = {
  required: "Required",
  invalidMoney: "Invalid amount",
  invalidWeight: "Invalid weight",
  positive: "Must be positive",
  referenceRequired: "Reference required",
  noteRequired: "Note required",
  maxItems: "Too many items",
  overpayment: "Overpayment",
};

function draftLine(overrides: Partial<SaleLineDraft> = {}): SaleLineDraft {
  return {
    purchaseItemId: 7,
    rubberTypeId: 1,
    lotVoucherNo: "P-0001",
    purchaseDate: "2026-01-15",
    costPricePerLb: 4500,
    remainingLb: "5.00",
    weightOutLb: "5.00",
    weightSoldLb: "4.50",
    sellPricePerLb: "5000",
    ...overrides,
  };
}

describe("PROJECT.md section 8 example", () => {
  it("sells 5.00 lb of RSS1 bought at 4500 for 4.50 lb at 5000", () => {
    const line = draftLine();
    const lineTotals = computeSaleLineTotals(line);

    expect(lineTotals.line_revenue).toBe(22500);
    expect(lineTotals.line_cost).toBe(22500);
    expect(lineTotals.gross_profit).toBe(0);

    const totals = computeSaleTotals([line], 2000);

    expect(totals.total_weight_out_lb).toBe("5.00");
    expect(totals.total_weight_sold_lb).toBe("4.50");
    expect(totals.total_shrinkage_lb).toBe("0.50");
    expect(totals.total_revenue).toBe(22500);
    expect(totals.total_cost).toBe(22500);
    expect(totals.gross_profit).toBe(0);
    expect(totals.net_profit).toBe(-2000);
  });

  it("prefers API-provided line totals when they are present", () => {
    const totals = computeSaleTotals(
      [
        {
          weight_out_lb: "5.00",
          weight_sold_lb: "4.50",
          sell_price_per_lb: 5000,
          cost_price_per_lb: 4500,
          line_revenue: 22500,
          line_cost: 22500,
        },
      ],
      2000,
    );

    expect(totals.total_revenue).toBe(22500);
    expect(totals.total_cost).toBe(22500);
    expect(totals.net_profit).toBe(-2000);
  });
});

describe("sold weight validation", () => {
  it("rejects sold weight greater than taken-out weight", () => {
    expect(isWeightSoldValid("5.00", "4.50")).toBe(true);
    expect(isWeightSoldValid("5.00", "5.00")).toBe(true);
    expect(isWeightSoldValid("5.00", "5.01")).toBe(false);
    expect(isWeightSoldValid("0.00", "0.00")).toBe(false);
  });

  it("flags the offending line in the sale form", () => {
    const values: SaleFormValues = {
      buyerId: 1,
      saleDate: "2026-01-15",
      note: "",
      mode: "manual",
      dateRange: { preset: "today", from: "", to: "" },
      rubberTypeId: null,
      manualLotIds: [7],
      autoFill: false,
      sellPricePerLb: "5000",
      lines: [
        {
          purchaseItemId: 7,
          rubberTypeId: 1,
          lotVoucherNo: "P-0001",
          purchaseDate: "2026-01-15",
          costPricePerLb: 4500,
          remainingLb: "5.00",
          weightOutLb: "5.00",
          weightSoldLb: "5.01",
          sellPricePerLb: "5000",
        },
      ],
      initialPayment: {
        enabled: false,
        amount: "",
        method: "cash",
        reference: "",
        note: "",
      },
      costs: [],
    };

    const result = saleFormSchema(messages).safeParse(values);

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) => issue.path.join(".") === "lines.0.weightSoldLb",
        ),
      ).toBe(true);
    }
  });
});

describe("rubber type price helpers", () => {
  it("detects and applies a single price for one rubber type", () => {
    const lines: SaleLineDraft[] = [
      draftLine({ purchaseItemId: 1, sellPricePerLb: "4500" }),
      draftLine({ purchaseItemId: 2, sellPricePerLb: "5000" }),
      draftLine({ purchaseItemId: 3, rubberTypeId: 2, sellPricePerLb: "9000" }),
    ];

    expect(hasSamePriceForRubberType(lines, 1)).toBe(false);
    expect(hasSamePriceForRubberType(lines, 999)).toBe(false);

    const updated = setPriceForRubberType(lines, 1, 5000);

    expect(hasSamePriceForRubberType(updated, 1)).toBe(true);
    expect(updated[2].sellPricePerLb).toBe("9000");
    expect(lines[0].sellPricePerLb).toBe("4500");
  });
});
