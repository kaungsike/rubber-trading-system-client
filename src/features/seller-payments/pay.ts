import { apiErrorCode, apiFieldErrors } from "@/lib/form-errors";
import { formatKyats } from "@/lib/format";

/** One unpaid purchase voucher of a seller, with integer-kyat amounts. */
export type UnpaidVoucher = {
  id: string | number;
  sellerId: string | number;
  sellerName: string;
  voucherNo: string;
  /** Purchase date as YYYY-MM-DD. */
  date: string;
  totalKs: number;
  paidKs: number;
  remainingKs: number;
};

/** Money applied to one voucher by a seller payment (oldest first). */
export type PaymentAllocation = {
  voucherId: string | number;
  voucherNo: string;
  date: string;
  amountKs: number;
};

/** One seller row on the who-I-owe list. */
export type OwedSeller = {
  sellerId: string | number;
  name: string;
  balanceKs: number;
  unpaidCount: number;
  /** Oldest unpaid voucher date (YYYY-MM-DD), or null when none is listed. */
  oldestDate: string | null;
};

/** Parse a kyat amount input ("10,000" / "10000") to an integer amount. */
export function parseKyatInput(raw: string): number {
  const cleaned = raw.replace(/[,\s]/g, "");

  if (!/^[0-9]+$/.test(cleaned)) {
    return Number.NaN;
  }

  return Number(cleaned);
}

export type PayAmountValidation =
  | { ok: true; amountKs: number }
  | { ok: false; error: "invalid" | "over" };

/**
 * Validate a payment amount against the seller's remaining balance.
 * Amounts are integer kyat: must be > 0 and <= remaining (== remaining is
 * allowed and pays everything).
 */
export function validatePayAmount(
  amountKs: number,
  remainingKs: number,
): PayAmountValidation {
  if (!Number.isFinite(amountKs) || !Number.isInteger(amountKs) || amountKs <= 0) {
    return { ok: false, error: "invalid" };
  }

  if (amountKs > remainingKs) {
    return { ok: false, error: "over" };
  }

  return { ok: true, amountKs };
}

/** Oldest first: purchase date, then voucher number, then id. */
export function sortVouchersOldestFirst(
  vouchers: readonly UnpaidVoucher[],
): UnpaidVoucher[] {
  return [...vouchers].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.voucherNo !== b.voucherNo) return a.voucherNo < b.voucherNo ? -1 : 1;
    return String(a.id) < String(b.id) ? -1 : 1;
  });
}

export function totalRemainingKs(vouchers: readonly UnpaidVoucher[]): number {
  return vouchers.reduce((sum, voucher) => sum + voucher.remainingKs, 0);
}

/**
 * Split a payment across vouchers oldest first. Integer kyat only, so the
 * allocations always sum exactly to the amount (no rounding loss). The
 * caller validates the amount first; an amount larger than the total
 * remaining simply allocates every voucher in full.
 */
export function splitPaymentAcrossVouchers(
  vouchers: readonly UnpaidVoucher[],
  amountKs: number,
): PaymentAllocation[] {
  let left = amountKs;
  const allocations: PaymentAllocation[] = [];

  for (const voucher of sortVouchersOldestFirst(vouchers)) {
    if (left <= 0) break;
    if (voucher.remainingKs <= 0) continue;

    const applied = Math.min(voucher.remainingKs, left);
    allocations.push({
      voucherId: voucher.id,
      voucherNo: voucher.voucherNo,
      date: voucher.date,
      amountKs: applied,
    });
    left -= applied;
  }

  return allocations;
}

/**
 * The API rejects a payment dated before its voucher, so the chosen
 * payment date must not be earlier than any voucher the split touches.
 */
export function paymentDateBeforeAllocatedVoucher(
  paymentDate: string,
  allocations: readonly PaymentAllocation[],
): boolean {
  return allocations.some((allocation) => paymentDate < allocation.date);
}

/** Join already-localized preview parts (e.g. "ဘောင်ချာ P-1 ကို … Ks ပေးမည်"). */
export function joinPreviewParts(parts: readonly string[], joiner: string): string {
  return parts.join(joiner);
}

/** Format one allocation amount for display (shared by preview/confirm). */
export function formatAllocationAmount(amountKs: number): string {
  return formatKyats(amountKs);
}

/**
 * Merge balance rows (party id/name/balance) with the seller's unpaid
 * vouchers to build who-I-owe rows: largest balance first, with the unpaid
 * voucher count and oldest unpaid date filled in from the voucher list.
 */
export function groupOwedSellers(
  balances: readonly { partyId: string | number; name: string; balanceKs: number }[],
  vouchers: readonly UnpaidVoucher[],
): OwedSeller[] {
  const bySeller = new Map<string, { count: number; oldestDate: string | null }>();

  for (const voucher of vouchers) {
    const key = String(voucher.sellerId);
    const entry = bySeller.get(key) ?? { count: 0, oldestDate: null };
    entry.count += 1;
    if (!entry.oldestDate || voucher.date < entry.oldestDate) {
      entry.oldestDate = voucher.date;
    }
    bySeller.set(key, entry);
  }

  return balances
    .filter((row) => row.balanceKs > 0)
    .map((row) => {
      const stats = bySeller.get(String(row.partyId));
      return {
        sellerId: row.partyId,
        name: row.name,
        balanceKs: row.balanceKs,
        unpaidCount: stats?.count ?? 0,
        oldestDate: stats?.oldestDate ?? null,
      };
    })
    .sort((a, b) => b.balanceKs - a.balanceKs || a.name.localeCompare(b.name));
}

export type PayApiErrorMapping = {
  amount: boolean;
  date: boolean;
  note: boolean;
  generic: boolean;
};

/**
 * Map API 422 payment errors to plain localized field messages (the caller
 * supplies the wording; raw API text is never shown). Overpayment maps to
 * the amount field. Unknown failures map to `generic` (retry message).
 */
export function mapPayApiError(error: unknown): PayApiErrorMapping {
  const fields = apiFieldErrors(error);
  const mapping: PayApiErrorMapping = {
    amount: false,
    date: false,
    note: false,
    generic: false,
  };

  for (const key of Object.keys(fields)) {
    if (key === "amount") {
      mapping.amount = true;
    } else if (key === "payment_date" || key === "payment date") {
      mapping.date = true;
    } else if (key === "note") {
      mapping.note = true;
    } else {
      mapping.generic = true;
    }
  }

  if (apiErrorCode(error) === "overpayment") {
    mapping.amount = true;
    mapping.generic = false;
  }

  if (!mapping.amount && !mapping.date && !mapping.note && !mapping.generic) {
    mapping.generic = true;
  }

  return mapping;
}
