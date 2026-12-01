import { api } from "@/lib/api";

import type {
  PaginatedStockLots,
  StockLotDetail,
  StockLotsParams,
  StockSummaryResponse,
  StockValuationResponse,
} from "./types";

type QueryValue = string | number | boolean | undefined;

function toQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === "" || value === false) {
      return;
    }

    search.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  });

  const query = search.toString();

  return query ? `?${query}` : "";
}

function lotsQuery(params: StockLotsParams): string {
  return toQuery({
    rubber_type_id: params.rubber_type_id,
    seller_id: params.seller_id,
    from: params.from,
    to: params.to,
    voucher_no: params.voucher_no,
    q: params.q,
    in_stock_only: params.in_stock_only,
    include_empty: params.include_empty,
    sort: params.sort,
    direction: params.direction,
    page: params.page,
    per_page: params.per_page,
  });
}

export const stockApi = {
  summary: () => api.get<StockSummaryResponse>("/stock/summary"),
  valuation: () => api.get<StockValuationResponse>("/stock/valuation"),
  lots: (params: StockLotsParams) =>
    api.get<PaginatedStockLots>(`/stock/lots${lotsQuery(params)}`),
  lotDetail: (id: number | string) => api.get<StockLotDetail>(`/stock/lots/${id}`),
};