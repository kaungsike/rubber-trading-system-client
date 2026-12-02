import type {
  StockGrandTotal,
  StockSummaryResponse,
  StockSummaryRow,
} from "./types";

export const EMPTY_GRAND_TOTAL: StockGrandTotal = {
  remaining_lb: "0.00",
  cost_value: 0,
  lot_count: 0,
};

/**
 * Type guard for the real `/stock/summary` payload: `{ items, grand_total }`.
 * The API never sends a `summary` key, so any other shape is treated as invalid
 * and surfaced as an error state instead of crashing on `.filter`.
 */
export function isStockSummaryResponse(data: unknown): data is StockSummaryResponse {
  if (typeof data !== "object" || data === null) {
    return false;
  }

  const candidate = data as Record<string, unknown>;

  return (
    Array.isArray(candidate.items) &&
    typeof candidate.grand_total === "object" &&
    candidate.grand_total !== null
  );
}

/**
 * Safely extract the summary rows and grand total from a `/stock/summary`
 * response. Returns empty defaults for missing or malformed data so callers
 * never dereference `undefined`.
 */
export function selectStockSummary(data: unknown): {
  summary: StockSummaryRow[];
  grandTotal: StockGrandTotal;
} {
  if (!isStockSummaryResponse(data)) {
    return { summary: [], grandTotal: EMPTY_GRAND_TOTAL };
  }

  return { summary: data.items, grandTotal: data.grand_total };
}