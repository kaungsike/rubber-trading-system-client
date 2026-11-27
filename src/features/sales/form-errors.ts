import { apiErrorCode, apiFieldErrors } from "@/lib/form-errors";

export { apiErrorCode };

const FIELD_MAP: Record<string, string> = {
  buyer_id: "buyerId",
  buyer: "buyerId",
  sale_date: "saleDate",
  "sale date": "saleDate",
  date: "saleDate",
  mode: "mode",
  date_range: "dateRange",
  "date range": "dateRange",
  "date_range.preset": "dateRange.preset",
  "date_range.from": "dateRange.from",
  "date_range.to": "dateRange.to",
  "date range.preset": "dateRange.preset",
  "date range.from": "dateRange.from",
  "date range.to": "dateRange.to",
  rubber_type_id: "rubberTypeId",
  "rubber type": "rubberTypeId",
  manual_lots: "manualLotIds",
  "manual lots": "manualLotIds",
  auto_fill: "autoFill",
  "auto fill": "autoFill",
  sell_price_per_lb: "sellPricePerLb",
  "sell price per lb": "sellPricePerLb",
  note: "note",
  lines: "lines",
  items: "lines",
  costs: "costs",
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
  const field = key.replace(/^sales\./, "");
  const mapped = FIELD_MAP[field];

  if (mapped) {
    return mapped;
  }

  return field
    .replace(/^manual_lots\.(\d+)$/, "manualLotIds.$1")
    .replace(/^(?:lines|items)\.(\d+)\.purchase_item_id$/, "lines.$1.purchaseItemId")
    .replace(/^(?:lines|items)\.(\d+)\.rubber_type_id$/, "lines.$1.rubberTypeId")
    .replace(/^(?:lines|items)\.(\d+)\.lot_voucher_no$/, "lines.$1.lotVoucherNo")
    .replace(/^(?:lines|items)\.(\d+)\.purchase_date$/, "lines.$1.purchaseDate")
    .replace(/^(?:lines|items)\.(\d+)\.cost_price_per_lb$/, "lines.$1.costPricePerLb")
    .replace(/^(?:lines|items)\.(\d+)\.remaining_lb$/, "lines.$1.remainingLb")
    .replace(/^(?:lines|items)\.(\d+)\.weight_out_lb$/, "lines.$1.weightOutLb")
    .replace(/^(?:lines|items)\.(\d+)\.weight_sold_lb$/, "lines.$1.weightSoldLb")
    .replace(/^(?:lines|items)\.(\d+)\.sell_price_per_lb$/, "lines.$1.sellPricePerLb")
    .replace(/^(?:lines|items)\.(\d+)\.weight_out$/, "lines.$1.weightOutLb")
    .replace(/^(?:lines|items)\.(\d+)\.weight_sold$/, "lines.$1.weightSoldLb")
    .replace(/^costs\.(\d+)\.expense_date$/, "costs.$1.expenseDate")
    .replace(/^costs\.(\d+)\.amount$/, "costs.$1.amount")
    .replace(/^costs\.(\d+)\.category$/, "costs.$1.category")
    .replace(/^costs\.(\d+)\.note$/, "costs.$1.note");
}

/** Map API 422 field errors onto react-hook-form sale fields. */
export function applySaleApiErrors(
  error: unknown,
  setError: (name: string, message: string) => void,
): void {
  Object.entries(apiFieldErrors(error)).forEach(([key, message]) => {
    setError(mapField(key), message);
  });
}
