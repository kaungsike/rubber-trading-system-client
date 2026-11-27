import { apiErrorCode, apiFieldErrors } from "@/lib/form-errors";

export { apiErrorCode };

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

/** Map API 422 field errors onto react-hook-form fields. */
export function applyPurchaseApiErrors(
  error: unknown,
  setError: (name: string, message: string) => void,
): void {
  Object.entries(apiFieldErrors(error)).forEach(([key, message]) => {
    setError(mapField(key), message);
  });
}
