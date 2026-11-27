export type PurchaseStatus = "unpaid" | "partial" | "paid";
export type PaymentMethod = "cash" | "bank_transfer" | "other";
export type ExpenseCategory = "transport" | "labor" | "loading" | "other";
export type PurchaseVoucherLanguage = "en" | "my";
export type VoucherSize = "a4" | "receipt";

export type ApiErrorCode =
  | "validation_failed"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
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

export type PurchaseItem = {
  id: number | string;
  purchase_id: number | string;
  rubber_type_id: number | string;
  rubber_type?: RubberTypeSummary | null;
  weight_in_lb: string;
  price_per_lb: number;
  line_total: number;
  remaining_lb: string;
};

export type PurchasePayment = {
  id: number | string;
  payable_type: "purchase";
  payable_id: number | string;
  payment_date: string;
  amount: number;
  method: PaymentMethod;
  method_label?: string;
  reference: string | null;
  note: string | null;
  created_by: number | string | null;
  created_by_name?: string | null;
};

export type PurchaseExpense = {
  id: number | string;
  expense_date: string;
  category: ExpenseCategory;
  category_label?: string;
  amount: number;
  note: string | null;
  purchase_id: number | string | null;
};

export type SellerOnPurchase = {
  id: number | string;
  name: string;
  phone: string | null;
  address: string | null;
  note?: string | null;
  deleted_at: string | null;
};

export type Purchase = {
  id: number | string;
  voucher_no: string;
  seller_id: number | string;
  seller?: SellerOnPurchase | null;
  purchase_date: string;
  total_weight_lb: string;
  total_amount: number;
  paid_amount: number;
  balance: number;
  status: PurchaseStatus;
  status_label?: string;
  note: string | null;
  items_count?: number;
  items?: PurchaseItem[];
  payments?: PurchasePayment[];
  expenses?: PurchaseExpense[];
  created_by: number | string | null;
  created_by_name?: string | null;
  deleted_at?: string | null;
  created_at?: string | null;
};

export type PurchaseListParams = {
  q?: string;
  from?: string;
  to?: string;
  seller_id?: number | string;
  status?: PurchaseStatus;
  created_by?: number | string;
  rubber_type_id?: number | string;
  trashed?: "with" | "only";
  sort?: string;
  direction?: "asc" | "desc";
  page?: number;
  per_page?: number;
};

export type PurchaseItemInput = {
  rubber_type_id: number;
  weight_in_lb: string;
  price_per_lb: number;
};

export type PaymentInput = {
  payment_date: string;
  amount: number;
  method: PaymentMethod;
  reference: string | null;
  note: string | null;
};

export type CreatePurchaseInput = {
  seller_id: number;
  purchase_date: string;
  note: string | null;
  items: PurchaseItemInput[];
  initial_payment?: PaymentInput;
};

export type UpdatePurchaseInput = {
  seller_id?: number;
  purchase_date?: string;
  note?: string;
  items?: PurchaseItemInput[];
};

export type ExpenseInput = {
  expense_date: string;
  category: ExpenseCategory;
  amount: number;
  note: string | null;
};

export type PurchaseTotals = {
  id: number | string;
  paid_amount: number;
  balance: number;
  status: PurchaseStatus;
};

export type PaymentMutationResponse = {
  id: number | string;
  purchase: PurchaseTotals;
};

export type PurchaseVoucherItem = {
  rubber_type_id: number | string;
  code: string | null;
  rubber_type_name: string | null;
  weight_in_lb: string;
  price_per_lb: number;
  line_total: number;
  remaining_lb: string;
};

export type PurchaseVoucherPayment = {
  id: number | string;
  payment_date: string;
  amount: number;
  method: PaymentMethod;
  method_label: string;
  reference: string | null;
  note: string | null;
  created_by: string | null;
};

export type PurchaseVoucher = {
  language: PurchaseVoucherLanguage;
  labels: Record<string, string>;
  shop: {
    name: string | null;
    address: string | null;
    phone: string | null;
    logo_url: string | null;
  };
  purchase_id: number | string;
  voucher_no: string;
  date: string;
  seller: {
    id: number | string | null;
    name: string | null;
    phone: string | null;
    address: string | null;
    deleted_at: string | null;
  };
  prepared_by: {
    id: number | string | null;
    name: string | null;
  };
  items: PurchaseVoucherItem[];
  totals: {
    total_weight_lb: string;
    total_amount: number;
    paid_amount: number;
    balance: number;
    status: PurchaseStatus;
    status_label: string;
  };
  payments: PurchaseVoucherPayment[];
};
