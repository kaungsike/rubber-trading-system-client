import type { VoucherSize } from "./types";

const STORAGE_KEY = "purchase-voucher-print-size";

export function isVoucherSize(value: unknown): value is VoucherSize {
  return value === "a4" || value === "receipt";
}

export function getStoredVoucherSize(): VoucherSize | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isVoucherSize(value) ? value : null;
  } catch {
    return null;
  }
}

export function storeVoucherSize(size: VoucherSize): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, size);
  } catch {
    // Storage unavailable (private mode etc.) — the print flow still works.
  }
}

/** Size used when printing from the Buy success screen: last chosen, else 80mm receipt. */
export function resolveSuccessPrintSize(): VoucherSize {
  return getStoredVoucherSize() ?? "receipt";
}
