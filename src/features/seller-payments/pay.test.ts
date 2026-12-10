import { describe, expect, it } from "vitest";

import enMessages from "../../../messages/en.json";
import myMessages from "../../../messages/my.json";
import { ApiError } from "@/lib/api";

import {
  formatAllocationAmount,
  groupOwedSellers,
  joinPreviewParts,
  mapPayApiError,
  parseKyatInput,
  paymentDateBeforeAllocatedVoucher,
  sortVouchersOldestFirst,
  splitPaymentAcrossVouchers,
  totalRemainingKs,
  validatePayAmount,
  type UnpaidVoucher,
} from "./pay";

const SELLER = 7;

function voucher(
  overrides: Partial<UnpaidVoucher> & Pick<UnpaidVoucher, "id" | "voucherNo">,
): UnpaidVoucher {
  return {
    sellerId: SELLER,
    sellerName: "Test Seller",
    date: "2026-01-01",
    totalKs: 45000,
    paidKs: 0,
    remainingKs: 45000,
    ...overrides,
  };
}

describe("splitPaymentAcrossVouchers", () => {
  const vouchers = [
    voucher({ id: 3, voucherNo: "P-2026-0003", date: "2026-01-03", remainingKs: 10000 }),
    voucher({ id: 1, voucherNo: "P-2026-0001", date: "2026-01-01", remainingKs: 30000 }),
    voucher({ id: 2, voucherNo: "P-2026-0002", date: "2026-01-02", remainingKs: 20000 }),
  ];

  it("applies oldest first with exact kyat amounts and no rounding loss", () => {
    const split = splitPaymentAcrossVouchers(vouchers, 45000);

    expect(split).toEqual([
      { voucherId: 1, voucherNo: "P-2026-0001", date: "2026-01-01", amountKs: 30000 },
      { voucherId: 2, voucherNo: "P-2026-0002", date: "2026-01-02", amountKs: 15000 },
    ]);
    expect(split.reduce((sum, a) => sum + a.amountKs, 0)).toBe(45000);
  });

  it("paying the exact total covers every voucher in full", () => {
    const split = splitPaymentAcrossVouchers(vouchers, 60000);

    expect(split.map((a) => a.amountKs)).toEqual([30000, 20000, 10000]);
    expect(split.reduce((sum, a) => sum + a.amountKs, 0)).toBe(60000);
  });

  it("a 1-kyat payment lands entirely on the oldest voucher", () => {
    expect(splitPaymentAcrossVouchers(vouchers, 1)).toEqual([
      { voucherId: 1, voucherNo: "P-2026-0001", date: "2026-01-01", amountKs: 1 },
    ]);
  });

  it("sums to the amount for odd amounts spanning three vouchers", () => {
    const split = splitPaymentAcrossVouchers(vouchers, 59999);
    expect(split.reduce((sum, a) => sum + a.amountKs, 0)).toBe(59999);
    expect(split.map((a) => a.amountKs)).toEqual([30000, 20000, 9999]);
  });
});

describe("validatePayAmount", () => {
  it("rejects 0, negative, NaN and fractional amounts", () => {
    expect(validatePayAmount(0, 90000)).toEqual({ ok: false, error: "invalid" });
    expect(validatePayAmount(-5000, 90000)).toEqual({ ok: false, error: "invalid" });
    expect(validatePayAmount(Number.NaN, 90000)).toEqual({ ok: false, error: "invalid" });
    expect(validatePayAmount(100.5, 90000)).toEqual({ ok: false, error: "invalid" });
  });

  it("rejects more than the remaining balance", () => {
    expect(validatePayAmount(90001, 90000)).toEqual({ ok: false, error: "over" });
  });

  it("allows exactly the remaining balance and anything smaller", () => {
    expect(validatePayAmount(90000, 90000)).toEqual({ ok: true, amountKs: 90000 });
    expect(validatePayAmount(1, 90000)).toEqual({ ok: true, amountKs: 1 });
  });
});

describe("parseKyatInput", () => {
  it("parses grouped and plain integers", () => {
    expect(parseKyatInput("10,000")).toBe(10000);
    expect(parseKyatInput(" 10000 ")).toBe(10000);
    expect(parseKyatInput("45000")).toBe(45000);
  });

  it("rejects decimals, signs and empty input", () => {
    expect(parseKyatInput("10.5")).toBeNaN();
    expect(parseKyatInput("-5000")).toBeNaN();
    expect(parseKyatInput("")).toBeNaN();
    expect(parseKyatInput("abc")).toBeNaN();
  });
});

describe("preview and date guard", () => {
  const vouchers = [
    voucher({ id: 1, voucherNo: "P-2026-0391", date: "2026-01-10", remainingKs: 45000 }),
    voucher({ id: 2, voucherNo: "P-2026-0402", date: "2026-01-20", remainingKs: 45000 }),
  ];

  it("preview parts use the real voucher numbers and amounts", () => {
    const split = splitPaymentAcrossVouchers(vouchers, 60000);
    const text = joinPreviewParts(
      split.map(
        (a) =>
          `ဘောင်ချာ ${a.voucherNo} ကို ${formatAllocationAmount(a.amountKs)} ပေးမည်`,
      ),
      "၊ ",
    );

    expect(text).toBe(
      "ဘောင်ချာ P-2026-0391 ကို 45,000 Ks ပေးမည်၊ ဘောင်ချာ P-2026-0402 ကို 15,000 Ks ပေးမည်",
    );
  });

  it("blocks a payment date earlier than an allocated voucher", () => {
    const split = splitPaymentAcrossVouchers(vouchers, 60000);

    expect(paymentDateBeforeAllocatedVoucher("2026-01-15", split)).toBe(true);
    expect(paymentDateBeforeAllocatedVoucher("2026-01-20", split)).toBe(false);
    expect(paymentDateBeforeAllocatedVoucher("2026-01-21", split)).toBe(false);
  });
});

describe("groupOwedSellers and sorting", () => {
  it("merges balances with unpaid counts and oldest dates, largest first", () => {
    const rows = groupOwedSellers(
      [
        { partyId: 9, name: "Small Seller", balanceKs: 10000 },
        { partyId: SELLER, name: "Big Seller", balanceKs: 90000 },
        { partyId: 11, name: "Settled Seller", balanceKs: 0 },
      ],
      [
        voucher({ id: 2, voucherNo: "P-2", date: "2026-02-01", remainingKs: 45000 }),
        voucher({ id: 1, voucherNo: "P-1", date: "2026-01-01", remainingKs: 45000 }),
        voucher({
          id: 3,
          voucherNo: "P-3",
          sellerId: 9,
          date: "2026-03-01",
          remainingKs: 10000,
        }),
      ],
    );

    expect(rows).toEqual([
      {
        sellerId: SELLER,
        name: "Big Seller",
        balanceKs: 90000,
        unpaidCount: 2,
        oldestDate: "2026-01-01",
      },
      {
        sellerId: 9,
        name: "Small Seller",
        balanceKs: 10000,
        unpaidCount: 1,
        oldestDate: "2026-03-01",
      },
    ]);
  });

  it("sorts vouchers oldest first by date then voucher number", () => {
    const sorted = sortVouchersOldestFirst([
      voucher({ id: 2, voucherNo: "P-2026-0002", date: "2026-01-01" }),
      voucher({ id: 1, voucherNo: "P-2026-0001", date: "2026-01-01" }),
      voucher({ id: 3, voucherNo: "P-2026-0003", date: "2025-12-31" }),
    ]);

    expect(sorted.map((v) => v.id)).toEqual([3, 1, 2]);
    expect(totalRemainingKs(sorted)).toBe(135000);
  });
});

describe("mapPayApiError", () => {
  it("maps 422 amount/date/note fields without leaking raw text", () => {
    const mapping = mapPayApiError(
      new ApiError("raw api text", 422, {
        amount: ["The amount field is required."],
        payment_date: ["The payment date must be a date after or equal to 2026-01-01."],
        note: ["The note may not be greater than 2000 characters."],
      }),
    );

    expect(mapping).toEqual({ amount: true, date: true, note: true, generic: false });
  });

  it("maps the overpayment business error to the amount field", () => {
    const mapping = mapPayApiError(
      new ApiError("raw api text", 422, {
        amount: ["Payment exceeds the remaining balance of 30,000."],
        error_code: "overpayment",
      }),
    );

    expect(mapping).toEqual({ amount: true, date: false, note: false, generic: false });
  });

  it("maps unknown errors to generic", () => {
    expect(mapPayApiError(new Error("network down"))).toEqual({
      amount: false,
      date: false,
      note: false,
      generic: true,
    });
    expect(
      mapPayApiError(new ApiError("raw", 422, { seller_id: ["The seller field is required."] })),
    ).toEqual({ amount: false, date: false, note: false, generic: true });
  });
});

describe("paySellers translations", () => {
  const en = enMessages.paySellers as Record<string, string>;
  const my = myMessages.paySellers as Record<string, string>;

  it("has identical keys in en and my", () => {
    expect(Object.keys(my).sort()).toEqual(Object.keys(en).sort());
  });

  it("my values use Myanmar script (except the punctuation joiner) with no U+FFFD", () => {
    const myanmar = /[\u1000-\u109F]/;

    for (const [key, value] of Object.entries(my)) {
      expect(value, key).not.toContain("�");
      if (key === "previewJoin") continue;
      expect(myanmar.test(value), `${key}: ${value}`).toBe(true);
    }
  });

  it("has the nav, more and buy additions in both languages", () => {
    const enNav = enMessages.nav as Record<string, string>;
    const myNav = myMessages.nav as Record<string, string>;
    const enMore = enMessages.more.items as Record<string, string>;
    const myMore = myMessages.more.items as Record<string, string>;
    const enBuy = enMessages.buy as Record<string, string>;
    const myBuy = myMessages.buy as Record<string, string>;

    expect(enNav.pay).toBe("Pay");
    expect(myNav.pay).toBe("ပေးမည်");
    expect(enMore.paySellers).toBe("Pay sellers");
    expect(myMore.paySellers).toBe("ငွေပေးမည်");
    expect(enBuy.payRemaining).toBe("Pay remaining money");
    expect(myBuy.payRemaining).toBe("ကျန်ငွေပေးမည်");
  });
});
