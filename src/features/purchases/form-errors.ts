import { ApiError } from "@/lib/api";

const FIELD_MAP: Record<string, string> = {
  seller_id: "sellerId",
  seller: "sellerId",
  purchase_date: "purchaseDate",
  "purchase date": "purchaseDate",
  note: "note",
  "initial_payment.amount": "initialPayment.amount",
  "initial_payment.method": "initialPayment.method",
  "initial_payment.reference": "initialPayment.reference",
  "initial_payment.note": "initialPayment.note",
  amount: "amount",
  payment_date: "paymentDate",
  "payment date": "paymentDate",
  method: "method",
  reference: "reference",
  expense_date: "expenseDate",
  "expense date": "expenseDate",
  category: "category",
};

function firstMessage(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return firstMessage(value[0]);
  }

  return undefined;
}

function mapField(key: string): string {
  const mapped = FIELD_MAP[key];

  if (mapped) {
    return mapped;
  }

  return key
    .replace(/^items\.(\d+)\.rubber_type_id$/, "items.$1.rubberTypeId")
    .replace(/^items\.(\d+)\.weight_in_lb$/, "items.$1.weightInLb")
    .replace(/^items\.(\d+)\.price_per_lb$/, "items.$1.pricePerLb")
    .replace(/^items\.(\d+)\.rubber type$/, "items.$1.rubberTypeId")
    .replace(/^items\.(\d+)\.weight$/, "items.$1.weightInLb")
    .replace(/^items\.(\d+)\.price per lb$/, "items.$1.pricePerLb");
}

/** Return the API's `error_code` so callers can branch without parsing text. */
export function apiErrorCode(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) {
    return undefined;
  }

  const errors = error.errors;

  if (errors && typeof errors === "object" && !Array.isArray(errors)) {
    const code = (errors as Record<string, unknown>).error_code;

    if (typeof code === "string") {
      return code;
    }
  }

  return undefined;
}

/** Map API 422 field errors onto react-hook-form fields. */
export function applyPurchaseApiErrors(
  error: unknown,
  setError: (name: string, message: string) => void,
): void {
  if (!(error instanceof ApiError) || error.status !== 422) {
    return;
  }

  const errors = error.errors;

  if (!errors || typeof errors !== "object" || Array.isArray(errors)) {
    return;
  }

  Object.entries(errors as Record<string, unknown>).forEach(([key, value]) => {
    if (key === "error_code") {
      return;
    }

    const message = firstMessage(value);

    if (message) {
      setError(mapField(key), message);
    }
  });
}
