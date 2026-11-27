export type ExpenseCategory = "transport" | "labor" | "loading" | "other";

export type ExpenseLinkFilter = "all" | "general" | "linked";

export type TrashedFilter = "active" | "with" | "only";

export type Expense = {
  id: number | string;
  expense_date: string;
  category: ExpenseCategory;
  category_label?: string;
  amount: number;
  note: string | null;
  purchase_id: number | string | null;
  sale_id: number | string | null;
  created_by: number | string | null;
  updated_by: number | string | null;
  deleted_by: number | string | null;
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ExpenseListParams = {
  from?: string;
  to?: string;
  category?: ExpenseCategory;
  purchase_id?: number | string;
  sale_id?: number | string;
  created_by?: number | string;
  link?: ExpenseLinkFilter;
  q?: string;
  trashed?: TrashedFilter;
  sort?: string;
  direction?: "asc" | "desc";
  page?: number;
  per_page?: number;
};

export type ExpenseInput = {
  expense_date: string;
  category: ExpenseCategory;
  amount: number;
  note: string | null;
  purchase_id?: number | string | null;
  sale_id?: number | string | null;
};

export type UpdateExpenseInput = Partial<ExpenseInput>;

/** A purchase or sale that a general expense can be linked to. */
export type VoucherLinkOption = {
  kind: "purchase" | "sale";
  id: number | string;
  voucher_no: string;
  date: string;
};
