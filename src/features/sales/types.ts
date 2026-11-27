export type SaleStatus = "unpaid" | "partial" | "paid";
export type PaymentStatus = SaleStatus;
export type PaymentMethod = "cash" | "bank_transfer" | "other";
export type ExpenseCategory = "transport" | "labor" | "loading" | "other";
export type SaleMode = "all_stock" | "date_range" | "rubber_type" | "manual";
export type DateRangePreset = "today" | "this_week" | "this_month" | "custom";
export type SaleVoucherLanguage = "en" | "my";
export type VoucherSize = "a4" | "receipt";

export type SaleErrorCode =
  | "validation_failed"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "insufficient_stock"
  | "purchase_in_use"
  | "document_has_payments"
  | "overpayment"
  | "invalid_state"
  | "rate_limited"
  | "server_error";

export type RubberTypeSummary = {
  id: number | string;
  code: string;
  name_en: string;
  name_my: string | null;
};

export type RubberTypeOnLot = RubberTypeSummary & {
  is_active: boolean;
  deleted_at: string | null;
};

/** Stock lot record returned by GET /stock/lots. */
export type StockLot = {
  id: number | string;
  purchase_id: number | string;
  voucher_no: string;
  purchase_date: string;
  age_in_days: number;
  seller: string | null;
  rubber_type: RubberTypeOnLot;
  weight_in_lb: string;
  remaining_lb: string;
  price_per_lb: number;
  remaining_value: number;
  created_at: string | null;
  updated_at: string | null;
};

export type StockLotParams = {
  rubber_type_id?: number | string;
  seller_id?: number | string;
  from?: string;
  to?: string;
  voucher_no?: string;
  q?: string;
  in_stock_only?: boolean;
  include_empty?: boolean;
  sort?: string;
  direction?: "asc" | "desc";
  page?: number;
  per_page?: number;
};

/** Lot snapshot embedded in a sale line. */
export type LotOnSaleItem = {
  id: number | string;
  voucher_no: string;
  purchase_date: string;
  weight_in_lb: string;
  price_per_lb: number;
  remaining_lb: string;
};

export type SaleItem = {
  id: number | string;
  sale_id: number | string;
  purchase_item_id: number | string;
  lot?: LotOnSaleItem | null;
  rubber_type_id: number | string;
  rubber_type?: RubberTypeSummary | null;
  weight_out_lb: string;
  weight_sold_lb: string;
  shrinkage_lb: string;
  sell_price_per_lb: number;
  line_revenue: number;
  line_cost: number;
  created_at: string | null;
  updated_at: string | null;
};

export type BuyerOnSale = {
  id: number | string;
  name: string;
  company_name: string | null;
  phone: string | null;
  address: string | null;
  note?: string | null;
  deleted_at: string | null;
};

export type SalePayment = {
  id: number | string;
  payable_type?: "sale";
  payable_id?: number | string;
  payment_date: string;
  amount: number;
  method: PaymentMethod;
  method_label?: string;
  reference: string | null;
  note: string | null;
  created_by: number | string | null;
  created_by_name?: string | null;
};

export type SaleExpense = {
  id: number | string;
  expense_date: string;
  category: ExpenseCategory;
  category_label?: string;
  amount: number;
  note: string | null;
  sale_id?: number | string | null;
};

export type Sale = {
  id: number | string;
  voucher_no: string;
  buyer_id: number | string;
  buyer?: BuyerOnSale | null;
  sale_date: string;
  total_weight_out_lb: string;
  total_weight_sold_lb: string;
  total_shrinkage_lb: string;
  total_revenue: number;
  total_cost: number;
  gross_profit: number;
  linked_costs_total: number;
  net_profit: number;
  paid_amount: number;
  balance: number;
  status: SaleStatus;
  status_label?: string;
  note: string | null;
  items_count?: number;
  items?: SaleItem[];
  payments?: SalePayment[];
  expenses?: SaleExpense[];
  created_by: number | string | null;
  created_by_name?: string | null;
  updated_by: number | string | null;
  deleted_by: number | string | null;
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type SaleListParams = {
  q?: string;
  from?: string;
  to?: string;
  buyer_id?: number | string;
  status?: SaleStatus;
  created_by?: number | string;
  rubber_type_id?: number | string;
  trashed?: "with" | "only";
  sort?: string;
  direction?: "asc" | "desc";
  page?: number;
  per_page?: number;
};

export type SaleLineInput = {
  purchase_item_id: number;
  weight_out_lb: string;
  weight_sold_lb: string;
  sell_price_per_lb: number;
};

export type SaleDateRangeInput = {
  preset: DateRangePreset;
  from: string | null;
  to: string | null;
};

export type SaleSelectionInput = {
  buyer_id: number;
  sale_date: string;
  mode: SaleMode;
  date_range: SaleDateRangeInput;
  rubber_type_id: number | null;
  manual_lots?: number[];
  auto_fill: boolean;
  sell_price_per_lb: number | null;
  lines: SaleLineInput[];
};

export type PaymentInput = {
  payment_date: string;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
};

export type ExpenseInput = {
  expense_date: string;
  category: ExpenseCategory;
  amount: number;
  note: string | null;
};

export type SalePreviewInput = SaleSelectionInput & {
  initial_payment?: PaymentInput;
  costs?: ExpenseInput[];
};

export type CreateSaleInput = SaleSelectionInput & {
  note: string | null;
  initial_payment?: PaymentInput;
  costs?: ExpenseInput[];
};

export type UpdateSaleInput = Partial<
  Omit<CreateSaleInput, "initial_payment" | "costs">
>;

export type SalePreviewLot = {
  voucher_no: string;
  purchase_date: string;
  seller: string | null;
  remaining_lb: string;
  price_per_lb: number;
};

export type SalePreviewLine = {
  purchase_item_id: number | string;
  rubber_type_id: number | string;
  lot: SalePreviewLot;
  weight_out_lb: string;
  weight_sold_lb: string;
  shrinkage_lb: string;
  sell_price_per_lb: number;
  line_revenue: number;
  line_cost: number;
};

export type SalePreviewTotals = {
  total_weight_out_lb: string;
  total_weight_sold_lb: string;
  total_shrinkage_lb: string;
  total_revenue: number;
  total_cost: number;
  gross_profit: number;
  paid_amount: number;
  balance: number;
  status: SaleStatus;
  status_label?: string;
};

export type SalePreview = {
  buyer: BuyerOnSale;
  date_range: SaleDateRangeInput;
  selection: {
    lot_count: number;
    total_remaining_lb: string;
    total_cost_value: number;
  };
  lines: SalePreviewLine[];
  totals: SalePreviewTotals;
};

export type SaleTotals = {
  id: number | string;
  paid_amount: number;
  balance: number;
  status: SaleStatus;
};

export type PaymentMutationResponse = {
  id: number | string;
  sale: SaleTotals;
};

export type SaleVoucherItem = {
  rubber_type_id: number | string;
  code: string | null;
  rubber_type_name: string | null;
  lot_voucher_no: string | null;
  lot_purchase_date: string | null;
  weight_out_lb: string;
  weight_sold_lb: string;
  shrinkage_lb: string;
  price_per_lb: number;
  line_revenue: number;
};

export type SaleVoucherPayment = {
  id: number | string;
  payment_date: string;
  amount: number;
  method: PaymentMethod;
  method_label: string;
  reference: string | null;
  note: string | null;
  created_by: string | null;
};

export type SaleVoucherSubtotal = {
  rubber_type_id: number | string;
  code: string | null;
  rubber_type_name: string | null;
  total_weight_out_lb: string;
  total_weight_sold_lb: string;
  total_revenue: number;
};

/** Sale vouchers deliberately omit cost/profit from items and subtotals. */
export type SaleVoucherTotals = {
  total_weight_out_lb: string;
  total_weight_sold_lb: string;
  total_shrinkage_lb: string;
  total_revenue: number;
  total_cost?: number;
  paid_amount: number;
  balance: number;
  status: SaleStatus;
  status_label: string;
};

export type SaleVoucher = {
  language: SaleVoucherLanguage;
  labels: Record<string, string>;
  shop: {
    name: string | null;
    address: string | null;
    phone: string | null;
    logo_url: string | null;
  };
  printed_at: string;
  sale_id: number | string;
  voucher_no: string;
  date: string;
  buyer: {
    id: number | string | null;
    name: string | null;
    company_name: string | null;
    phone: string | null;
    address: string | null;
    deleted_at: string | null;
  };
  prepared_by: {
    id: number | string | null;
    name: string | null;
  };
  items: SaleVoucherItem[];
  subtotals: SaleVoucherSubtotal[];
  by_rubber_type: SaleVoucherSubtotal[];
  totals: SaleVoucherTotals;
  payments: SaleVoucherPayment[];
};
