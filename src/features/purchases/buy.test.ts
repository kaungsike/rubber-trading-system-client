import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { roundHalfUp } from "@/lib/money";

import {
  buildPurchasePayload,
  buyLineTotalKs,
  computeBuyTotals,
  derivePaidKs,
  ensureBuyCard,
  formatConfirmationValues,
  hasPriceToday,
  mapBuyApiError,
  recentSellerIds,
  remainingKs,
  removeBuyCard,
  sanitizeWeightInput,
  sortByNameAZ,
  validateBuyForm,
  validatePartialPayment,
  withCardWeight,
  type BuyCard,
} from "./buy";
import {
  getStoredVoucherSize,
  resolveSuccessPrintSize,
  storeVoucherSize,
} from "./voucher-print-size";

const TODAY = "2026-12-10";

describe("buy line totals (shared money helper)", () => {
  it("matches roundHalfUp for a normal line", () => {
    expect(buyLineTotalKs("45.50", 4500)).toBe(roundHalfUp("45.50", 4500));
    expect(buyLineTotalKs("45.50", 4500)).toBe(204750);
  });

  it("rounds a .5 kyat result half up", () => {
    // 2.5 lb x 4501 Ks = 11252.5 Ks -> 11253 (half up, not banker's rounding)
    expect(buyLineTotalKs("2.5", 4501)).toBe(11253);
    expect(roundHalfUp("2.50", 4501)).toBe(11253);
  });

  it("grand total is the sum of already-rounded lines", () => {
    const prices = new Map([
      ["1", 4501],
      ["2", 4501],
    ]);
    const totals = computeBuyTotals(
      [
        { rubberTypeId: "1", weight: "2.5" },
        { rubberTypeId: "2", weight: "1.5" },
      ],
      prices,
    );
    // 11252.5 -> 11253 and 6751.5 -> 6752; total 18005 (not round(18004))
    expect(totals.lines.map((line) => line.lineKs)).toEqual([11253, 6752]);
    expect(totals.totalKs).toBe(18005);
    expect(totals.totalWeight).toBe("4.00");
  });

  it("invalid or empty weight contributes zero", () => {
    expect(buyLineTotalKs("", 4500)).toBe(0);
    expect(buyLineTotalKs("abc", 4500)).toBe(0);
    expect(buyLineTotalKs("0", 4500)).toBe(0);
  });
});

describe("sanitizeWeightInput", () => {
  it("caps fraction at 2 decimals and integer at 7 digits", () => {
    expect(sanitizeWeightInput("12.345")).toBe("12.34");
    expect(sanitizeWeightInput("12345678")).toBe("1234567");
    expect(sanitizeWeightInput("1,234.5")).toBe("1234.5");
    expect(sanitizeWeightInput("abc12.3.4")).toBe("12.34");
  });
});

describe("partial payment rules", () => {
  it("accepts an amount above 0 and below the total", () => {
    expect(validatePartialPayment("100,000", 194750)).toEqual({
      paidKs: 100000,
      error: null,
    });
  });

  it("rejects empty, non-number and zero amounts", () => {
    expect(validatePartialPayment("", 1000).error).toBe("invalid");
    expect(validatePartialPayment("abc", 1000).error).toBe("invalid");
    expect(validatePartialPayment("0", 1000).error).toBe("notPositive");
  });

  it("rejects amounts equal to or above the total", () => {
    expect(validatePartialPayment("1000", 1000).error).toBe("tooLarge");
    expect(validatePartialPayment("1001", 1000).error).toBe("tooLarge");
  });

  it("paid never exceeds the total in any mode", () => {
    expect(derivePaidKs("full", null, 5000)).toBe(5000);
    expect(derivePaidKs("none", null, 5000)).toBe(0);
    expect(derivePaidKs("partial", 999999, 5000)).toBe(5000);
    expect(derivePaidKs("partial", 2000, 5000)).toBe(2000);
    expect(remainingKs(5000, derivePaidKs("partial", 999999, 5000))).toBe(0);
  });
});

describe("types without today's price", () => {
  it("only a price dated today counts as priced", () => {
    expect(
      hasPriceToday({ price_per_lb: 4500, price_date: TODAY }, TODAY),
    ).toBe(true);
    expect(
      hasPriceToday({ price_per_lb: 4500, price_date: "2026-12-09" }, TODAY),
    ).toBe(false);
    expect(hasPriceToday({ price_per_lb: null, price_date: null }, TODAY)).toBe(
      false,
    );
    expect(hasPriceToday(undefined, TODAY)).toBe(false);
    expect(hasPriceToday(null, TODAY)).toBe(false);
  });
});

describe("one card per rubber type", () => {
  it("reuses the existing card instead of adding a duplicate", () => {
    const withWeight: BuyCard[] = [{ rubberTypeId: "1", weight: "10" }];
    const again = ensureBuyCard(withWeight, "1");
    expect(again).toHaveLength(1);
    expect(again[0].weight).toBe("10");

    const added = ensureBuyCard(again, "2");
    expect(added.map((card) => card.rubberTypeId)).toEqual(["1", "2"]);
  });

  it("removes and updates cards by type id", () => {
    const cards: BuyCard[] = [
      { rubberTypeId: "1", weight: "10" },
      { rubberTypeId: "2", weight: "20" },
    ];
    expect(removeBuyCard(cards, "1").map((c) => c.rubberTypeId)).toEqual(["2"]);
    expect(withCardWeight(cards, "2", "25.5")[1].weight).toBe("25.5");
  });
});

describe("validateBuyForm", () => {
  const base = {
    sellerId: 7,
    cards: [{ rubberTypeId: "1", weight: "45.50" }] as BuyCard[],
    paymentMode: "full" as const,
    partialInput: "",
    totalKs: 204750,
    date: TODAY,
    today: TODAY,
  };

  it("accepts a complete full-payment form", () => {
    expect(validateBuyForm(base).valid).toBe(true);
  });

  it("flags missing seller, no rubber, bad weights, future date, bad partial", () => {
    expect(validateBuyForm({ ...base, sellerId: null }).seller).toBe(true);
    expect(validateBuyForm({ ...base, cards: [] }).items).toBe(true);
    expect(
      validateBuyForm({
        ...base,
        cards: [{ rubberTypeId: "1", weight: "" }],
      }).weightByTypeId["1"],
    ).toBe(true);
    expect(
      validateBuyForm({ ...base, cards: [{ rubberTypeId: "1", weight: "0" }] })
        .valid,
    ).toBe(false);
    expect(validateBuyForm({ ...base, date: "2026-12-11" }).date).toBe(true);
    expect(
      validateBuyForm({
        ...base,
        paymentMode: "partial",
        partialInput: "204750",
      }).payment,
    ).toBe(true);
  });
});

describe("buildPurchasePayload", () => {
  const state = {
    sellerId: 7,
    date: TODAY,
    note: "  test note ",
    cards: [{ rubberTypeId: "1", weight: "45.5" }] as BuyCard[],
    priceByTypeId: new Map([["1", 4500]]),
    totalKs: 204750,
  };

  it("full payment sends initial_payment for the total, canonical weight", () => {
    const body = buildPurchasePayload({
      ...state,
      paymentMode: "full",
      partialInput: "",
    });
    expect(body.seller_id).toBe(7);
    expect(body.purchase_date).toBe(TODAY);
    expect(body.note).toBe("test note");
    expect(body.items).toEqual([
      { rubber_type_id: 1, weight_in_lb: "45.50", price_per_lb: 4500 },
    ]);
    expect(body.initial_payment).toMatchObject({
      amount: 204750,
      method: "cash",
      payment_date: TODAY,
    });
  });

  it("partial payment sends only the partial amount; none sends none", () => {
    const partial = buildPurchasePayload({
      ...state,
      paymentMode: "partial",
      partialInput: "100,000",
    });
    expect(partial.initial_payment?.amount).toBe(100000);

    const none = buildPurchasePayload({
      ...state,
      paymentMode: "none",
      partialInput: "",
    });
    expect(none.initial_payment).toBeUndefined();
  });
});

describe("confirmation values", () => {
  it("formats the real numbers with units", () => {
    expect(
      formatConfirmationValues({
        sellerName: "Ko Aung",
        totalWeight: "45.50",
        totalKs: 194750,
        paidKs: 194750,
      }),
    ).toEqual({
      seller: "Ko Aung",
      weight: "45.50 lb",
      total: "194,750 Ks",
      paid: "194,750 Ks",
      remaining: "0 Ks",
    });
    expect(
      formatConfirmationValues({
        sellerName: "Ko Aung",
        totalWeight: "45.50",
        totalKs: 194750,
        paidKs: 100000,
      }).remaining,
    ).toBe("94,750 Ks");
  });
});

describe("mapBuyApiError", () => {
  const messages = {
    seller: "PLAIN_SELLER",
    items: "PLAIN_ITEMS",
    weight: "PLAIN_WEIGHT",
    payment: "PLAIN_PAYMENT",
    date: "PLAIN_DATE",
    note: "PLAIN_NOTE",
  };
  const cards: BuyCard[] = [{ rubberTypeId: "1", weight: "10" }];

  it("maps 422 fields to plain messages, never the raw API text", () => {
    const error = {
      status: 422,
      errors: {
        seller_id: ["The selected seller id is invalid."],
        "items.0.weight_in_lb": ["The weight field is required."],
        "initial_payment.amount": ["The amount field is required."],
        purchase_date: ["The purchase date format is invalid."],
      },
    };
    const mapping = mapBuyApiError(error, messages, cards);
    expect(mapping.seller).toBe("PLAIN_SELLER");
    expect(mapping.weightByTypeId["1"]).toBe(true);
    expect(mapping.payment).toBe("PLAIN_PAYMENT");
    expect(mapping.date).toBe("PLAIN_DATE");
    expect(mapping.generic).toBe(false);
    expect(JSON.stringify(mapping)).not.toContain("invalid.");
  });

  it("maps overpayment to the payment message", () => {
    const mapping = mapBuyApiError(
      { status: 422, errors: { error_code: "overpayment" } },
      messages,
      cards,
    );
    expect(mapping.payment).toBe("PLAIN_PAYMENT");
    expect(mapping.generic).toBe(false);
  });

  it("falls back to generic for unknown errors", () => {
    expect(mapBuyApiError(new Error("boom"), messages, cards).generic).toBe(
      true,
    );
    expect(
      mapBuyApiError(
        { status: 422, errors: { mystery_field: ["x"] } },
        messages,
        cards,
      ).generic,
    ).toBe(true);
  });
});

describe("recent sellers", () => {
  it("keeps first-seen order without duplicates", () => {
    expect(
      recentSellerIds([
        { seller_id: 3 },
        { seller_id: 1 },
        { seller_id: 3 },
        { seller_id: 2 },
      ]),
    ).toEqual(["3", "1", "2"]);
  });

  it("sorts sellers A-Z by name without mutating input", () => {
    const input = [{ name: "Zaw" }, { name: "Aung" }];
    expect(sortByNameAZ(input).map((s) => s.name)).toEqual(["Aung", "Zaw"]);
    expect(input.map((s) => s.name)).toEqual(["Zaw", "Aung"]);
  });
});

describe("voucher print-size storage", () => {
  it("defaults to receipt and never throws without localStorage", () => {
    expect(getStoredVoucherSize()).toBeNull();
    expect(resolveSuccessPrintSize()).toBe("receipt");
    expect(() => storeVoucherSize("a4")).not.toThrow();
  });
});

describe("buy translation keys", () => {
  const load = (file: string) =>
    JSON.parse(
      readFileSync(path.join(__dirname, "../../../messages", file), "utf8"),
    ) as { buy: Record<string, string> };
  const en = load("en.json").buy;
  const my = load("my.json").buy;

  it("en and my buy keys are identical sets", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
    expect(en.title).toBe("Buy rubber");
    expect(en.saveAndPrint).toBe("Save and print voucher");
    expect(en.successTitle).toBe("Saved");
  });

  it("my buy strings contain Myanmar script, no U+FFFD, no stray Latin", () => {
    const myanmar = /[\u1000-\uAF9F]/;
    for (const [key, value] of Object.entries(my)) {
      expect(value, `my buy.${key}`).toMatch(myanmar);
      expect(value, `my buy.${key}`).not.toContain("\uFFFD");
      const stripped = value
        .replace(/\{[^}]*\}/g, "")
        .split("lb")
        .join("")
        .split("Ks")
        .join("")
        .replace(/[0-9]/g, "")
        .replace(/[\s.,:%/()\-]/g, "");
      expect(stripped, `my buy.${key} stray Latin: ${stripped}`).not.toMatch(
        /[A-Za-z]/,
      );
    }
  });

  it("my confirmSummary carries the real-value placeholders", () => {
    for (const token of ["{seller}", "{weight}", "{total}", "{paid}", "{remaining}"]) {
      expect(my.confirmSummary).toContain(token);
      expect(en.confirmSummary).toContain(token);
    }
    expect(my.title).toBe("ရာဘာဝယ်မည်");
    expect(my.saveAndPrint).toBe("သိမ်းပြီး ပုံနှိပ်မည်");
    expect(my.successTitle).toBe("သိမ်းပြီးပါပြီ");
  });
});
