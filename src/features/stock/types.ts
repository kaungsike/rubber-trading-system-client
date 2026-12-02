export type StockRubberType = {
  id: number;
  code: string;
  name_en: string;
  name_my: string | null;
  is_active: boolean;
  sort_order: number;
  deleted_at: string | null;
};

export type StockSummaryRow = {
  rubber_type: StockRubberType;
  remaining_lb: string;
  cost_value: number;
  average_cost_per_lb: string;
  lot_count: number;
};

export type StockGrandTotal = {
  remaining_lb: string;
  cost_value: number;
  lot_count: number;
};

export type StockSeller = {
  id: number;
  name: string;
  deleted_at: string | null;
};

export type StockLotRubberType = {
  id: number;
  code: string;
  name_en: string;
  name_my: string | null;
  is_active: boolean;
  deleted_at: string | null;
};

export type StockSaleLine = {
  id: number;
  sale_id: number;
  voucher_no: string | null;
  weight_out_lb: string;
  weight_sold_lb: string;
  shrinkage_lb: string;
  sell_price_per_lb: number;
  line_revenue: number;
  line_cost: number;
};

export type StockLot = {
  id: number;
  purchase_id: number;
  voucher_no: string | null;
  purchase_date: string | null;
  age_in_days: number | null;
  seller: StockSeller | null;
  rubber_type: StockLotRubberType | null;
  weight_in_lb: string;
  remaining_lb: string;
  price_per_lb: number;
  remaining_value: number;
  sale_items?: StockSaleLine[];
  created_at: string | null;
  updated_at: string | null;
};

export type StockLotDetail = StockLot & {
  sale_items: StockSaleLine[];
};

export type StockSummaryResponse = {
  items: StockSummaryRow[];
  grand_total: StockGrandTotal;
};

export type StockValuationResponse = {
  remaining_lb: string;
  cost_value: number;
};

export type StockLotsParams = {
  rubber_type_id?: number | string;
  seller_id?: number | string;
  from?: string;
  to?: string;
  voucher_no?: string;
  q?: string;
  in_stock_only?: boolean;
  include_empty?: boolean | number;
  sort?: string;
  direction?: "asc" | "desc";
  page?: number;
  per_page?: number;
};

export type PaginatedStockLots = {
  items: StockLot[];
  meta: {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
  };
};

export const OLD_STOCK_THRESHOLD_DAYS = 30;