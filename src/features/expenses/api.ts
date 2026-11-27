import { api } from "@/lib/api";
import type { ApiUser, Paginated } from "@/lib/api-contracts";

import type {
  Expense,
  ExpenseInput,
  ExpenseListParams,
  UpdateExpenseInput,
  VoucherLinkOption,
} from "./types";

type QueryValue = string | number | boolean | undefined;

function toQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === "") {
      return;
    }

    search.set(key, String(value));
  });

  const query = search.toString();

  return query ? `?${query}` : "";
}

function expenseQuery(params: ExpenseListParams): string {
  return toQuery({
    from: params.from,
    to: params.to,
    category: params.category,
    purchase_id: params.purchase_id,
    sale_id: params.sale_id,
    created_by: params.created_by,
    link: params.link,
    q: params.q?.trim(),
    trashed: params.trashed === "active" ? undefined : params.trashed,
    sort: params.sort,
    direction: params.direction,
    page: params.page,
    per_page: params.per_page,
  });
}

type VoucherRow = {
  id: number | string;
  voucher_no: string;
  purchase_date?: string;
  sale_date?: string;
};

export const expensesApi = {
  users: (perPage = 100) =>
    api.get<Paginated<ApiUser>>(`/users${toQuery({ per_page: perPage })}`),
  list: (params: ExpenseListParams) =>
    api.get<Paginated<Expense>>(`/expenses${expenseQuery(params)}`),
  show: (id: number | string) => api.get<Expense>(`/expenses/${id}`),
  create: (input: ExpenseInput) => api.post<Expense>("/expenses", input),
  update: (id: number | string, input: UpdateExpenseInput) =>
    api.patch<Expense>(`/expenses/${id}`, input),
  remove: (id: number | string) => api.delete<null>(`/expenses/${id}`),
  restore: (id: number | string) =>
    api.post<Expense>(`/expenses/${id}/restore`),
  searchVouchers: async (search: string): Promise<VoucherLinkOption[]> => {
    const term = search.trim();

    if (term === "") {
      return [];
    }

    const query = toQuery({ q: term, per_page: 8 });

    const [purchases, sales] = await Promise.all([
      api.get<Paginated<VoucherRow>>(`/purchases${query}`),
      api.get<Paginated<VoucherRow>>(`/sales${query}`),
    ]);

    return [
      ...(purchases.data.items ?? []).map((row) => ({
        kind: "purchase" as const,
        id: row.id,
        voucher_no: row.voucher_no,
        date: row.purchase_date ?? "",
      })),
      ...(sales.data.items ?? []).map((row) => ({
        kind: "sale" as const,
        id: row.id,
        voucher_no: row.voucher_no,
        date: row.sale_date ?? "",
      })),
    ];
  },
};
