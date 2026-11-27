export type ReportPeriodKey =
  | "today"
  | "this_week"
  | "this_month"
  | "this_year"
  | "custom";

export type ReportGroupBy =
  | "day"
  | "week"
  | "month"
  | "year"
  | "buyer"
  | "seller"
  | "rubber_type"
  | "category";

export type ReportTabKey =
  | "profit"
  | "sales"
  | "purchases"
  | "stock"
  | "balances"
  | "expenses"
  | "rubberTypes"
  | "staff"
  | "lossMaking";

export type ReportLanguage = "en" | "my";

export type ReportParams = {
  period: ReportPeriodKey;
  from?: string;
  to?: string;
  group_by?: ReportGroupBy;
  show_all?: boolean;
  lang?: ReportLanguage;
};

export type ReportPeriod = {
  period: ReportPeriodKey;
  from: string;
  to: string;
  group_by: ReportGroupBy;
  days: number;
  date_basis: Record<string, string>;
};

export type ProfitMetrics = {
  total_purchases: number;
  paid_to_sellers: number;
  unpaid_to_sellers: number;
  total_sales: number;
  received_from_buyers: number;
  unreceived_from_buyers: number;
  revenue: number;
  cogs: number;
  gross_profit: number;
  expenses: number;
  net_profit: number;
  gross_margin: string;
  net_margin: string;
  sales_count: number;
  weight_sold_lb: string;
  shrinkage_lb: string;
  shrinkage_value: number;
  current_stock_lb: string;
  current_stock_value: number;
};

export type ProfitSeriesRow = {
  bucket: string;
  revenue: number;
  cogs: number;
  gross_profit: number;
  expenses: number;
  net_profit: number;
  gross_margin: string;
  net_margin: string;
  sales_count: number;
  weight_sold_lb: string;
  shrinkage_lb: string;
};

export type ExpenseCategoryRow = {
  category: "transport" | "labor" | "loading" | "other";
  category_label: string;
  count: number;
  amount: number;
};

export type ProfitReport = {
  period: ReportPeriod;
  metrics: ProfitMetrics;
  expenses_by_category: ExpenseCategoryRow[];
  series: ProfitSeriesRow[];
};

export type SaleGroupRow = {
  group: string;
  sales_count: number;
  weight_out_lb: string;
  weight_sold_lb: string;
  shrinkage_lb: string;
  revenue: number;
  cogs: number;
  gross_profit: number;
  party_id?: number;
};

export type SaleDetailRow = {
  id: number;
  voucher_no: string;
  sale_date: string;
  buyer: string | null;
  revenue: number;
  cost: number;
  gross_profit: number;
  status: string;
};

export type SalesReport = {
  period: ReportPeriod;
  group_by: ReportGroupBy;
  items: SaleGroupRow[];
  details: SaleDetailRow[];
  details_total: number;
};

export type PurchaseGroupRow = {
  group: string;
  purchase_count: number;
  weight_lb: string;
  amount: number;
  paid: number;
  balance: number;
  party_id?: number;
  paid_note?: string;
};

export type PurchaseDetailRow = {
  id: number;
  voucher_no: string;
  purchase_date: string;
  seller: string | null;
  amount: number;
  weight: string;
  paid: number;
  balance: number;
  status: string;
};

export type PurchasesReport = {
  period: ReportPeriod;
  group_by: ReportGroupBy;
  items: PurchaseGroupRow[];
  details: PurchaseDetailRow[];
  details_total: number;
};

export type ReportRubberType = {
  id: number;
  code: string | null;
  name_en: string | null;
  name_my: string | null;
  is_active?: boolean;
  sort_order?: number;
  deleted_at?: string | null;
};

export type StockSummaryRow = {
  rubber_type: ReportRubberType;
  remaining_lb: string;
  cost_value: number;
  average_cost_per_lb: string;
  lot_count: number;
};

export type StockItemRow = {
  purchase_voucher: string;
  purchase_date: string;
  seller: string | null;
  rubber_type: string | null;
  weight_in_lb: string;
  remaining_lb: string;
  price_per_lb: number;
  remaining_value: number;
  age_days: number;
};

export type StockReport = {
  period: null;
  summary: StockSummaryRow[];
  grand_total: {
    remaining_lb: string;
    cost_value: number;
    lot_count: number;
  };
  items: StockItemRow[];
};

export type BalanceAging = {
  "0_30": number;
  "31_60": number;
  "61_plus": number;
};

export type BalanceRow = {
  party_id: number;
  party: string | null;
  voucher_count: number;
  total_amount: number;
  paid: number;
  balance: number;
  aging: BalanceAging;
};

export type BalancesReport = {
  period: ReportPeriod;
  payables: BalanceRow[];
  receivables: BalanceRow[];
};

export type ExpenseReportRow = {
  group: string;
  group_label: string;
  count: number;
  amount: number;
};

export type ExpenseLinkBreakdownRow = {
  type: "general" | "linked";
  count: number;
  amount: number;
};

export type ExpensesReport = {
  period: ReportPeriod;
  group_by: ReportGroupBy;
  items: ExpenseReportRow[];
  total: {
    count: number;
    amount: number;
  };
  link_breakdown: ExpenseLinkBreakdownRow[];
};

export type RubberTypeReportRow = {
  rubber_type_id: number;
  rubber_type: ReportRubberType | null;
  bought_lb: string;
  sold_lb: string;
  weight_out_lb: string;
  shrinkage_lb: string;
  shrinkage_value: number;
  average_buy_price_per_lb: string;
  average_sell_price_per_lb: string;
  revenue: number;
  cogs: number;
  gross_profit: number;
};

export type RubberTypeReport = {
  period: ReportPeriod;
  items: RubberTypeReportRow[];
};

export type UserMetric = {
  count: number;
  value: number;
};

export type UserReportRow = {
  user_id: number;
  user: {
    id: number;
    name: string;
    role: "owner" | "accountant";
  } | null;
  purchases: UserMetric;
  sales: UserMetric;
  payments: UserMetric;
  expenses: UserMetric;
};

export type UserReport = {
  period: ReportPeriod;
  items: UserReportRow[];
};

export type LossMakingSaleRow = {
  id: number;
  voucher_no: string;
  sale_date: string;
  buyer: string | null;
  revenue: number;
  cogs: number;
  linked_costs_total: number;
  gross_profit: number;
  net_profit: number;
};

export type LossMakingSalesReport = {
  period: ReportPeriod;
  items: LossMakingSaleRow[];
  count: number;
};

export type DashboardRecentPurchase = {
  id: number;
  voucher_no: string;
  date: string;
  party: string | null;
  amount: number;
  status: string;
};

export type DashboardRecentSale = {
  id: number;
  voucher_no: string;
  date: string;
  party: string | null;
  amount: number;
  status: string;
};

export type DashboardReport = {
  date: string;
  today: {
    purchases: {
      count: number;
      total: number;
    };
    sales: {
      count: number;
      revenue: number;
      cost: number;
      net_profit: number;
    };
  };
  this_month: {
    from: string;
    to: string;
    net_profit: number;
  };
  stock: {
    remaining_lb: string;
    cost_value: number;
  };
  balances: {
    unpaid_to_sellers: number;
    unreceived_from_buyers: number;
  };
  recent_purchases: DashboardRecentPurchase[];
  recent_sales: DashboardRecentSale[];
  date_basis: Record<string, string>;
};
