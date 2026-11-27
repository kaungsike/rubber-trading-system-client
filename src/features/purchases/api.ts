import type { AxiosResponse } from "axios";

import { api } from "@/lib/api";
import type { ApiUser, Paginated } from "@/lib/api-contracts";

import type {
  CreatePurchaseInput,
  ExpenseInput,
  PaymentInput,
  PaymentMutationResponse,
  Purchase,
  PurchaseExpense,
  PurchaseListParams,
  PurchasePayment,
  PurchaseVoucher,
  PurchaseVoucherLanguage,
  UpdatePurchaseInput,
  VoucherSize,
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

function purchaseQuery(params: PurchaseListParams): string {
  return toQuery({
    q: params.q?.trim(),
    from: params.from,
    to: params.to,
    seller_id: params.seller_id,
    status: params.status,
    created_by: params.created_by,
    rubber_type_id: params.rubber_type_id,
    trashed: params.trashed,
    sort: params.sort,
    direction: params.direction,
    page: params.page,
    per_page: params.per_page,
  });
}

export const purchasesApi = {
  users: (perPage = 100) =>
    api.get<Paginated<ApiUser>>(`/users${toQuery({ per_page: perPage })}`),
  list: (params: PurchaseListParams) =>
    api.get<Paginated<Purchase>>(`/purchases${purchaseQuery(params)}`),
  show: (id: number | string) => api.get<Purchase>(`/purchases/${id}`),
  create: (input: CreatePurchaseInput) =>
    api.post<Purchase>("/purchases", input),
  update: (id: number | string, input: UpdatePurchaseInput) =>
    api.patch<Purchase>(`/purchases/${id}`, input),
  remove: (id: number | string) => api.delete<null>(`/purchases/${id}`),
  restore: (id: number | string) =>
    api.post<Purchase>(`/purchases/${id}/restore`),
  voucher: (id: number | string, lang: PurchaseVoucherLanguage) =>
    api.get<PurchaseVoucher>(
      `/purchases/${id}/voucher${toQuery({ lang })}`,
    ),
  voucherPdf: (
    id: number | string,
    locale: PurchaseVoucherLanguage,
    size: VoucherSize,
  ): Promise<AxiosResponse<Blob>> =>
    api.get<Blob>(
      `/purchases/${id}/voucher.pdf${toQuery({ locale, size })}`,
      { responseType: "blob" },
    ),
  payments: {
    list: (id: number | string) =>
      api.get<Paginated<PurchasePayment>>(`/purchases/${id}/payments`),
    create: (id: number | string, input: PaymentInput) =>
      api.post<PaymentMutationResponse>(`/purchases/${id}/payments`, input),
    remove: (id: number | string, paymentId: number | string) =>
      api.delete<PaymentMutationResponse>(
        `/purchases/${id}/payments/${paymentId}`,
      ),
  },
  expenses: {
    list: (id: number | string) =>
      api.get<Paginated<PurchaseExpense>>(`/purchases/${id}/expenses`),
    create: (id: number | string, input: ExpenseInput) =>
      api.post<PurchaseExpense>(`/purchases/${id}/expenses`, input),
    remove: (id: number | string, expenseId: number | string) =>
      api.delete<null>(`/purchases/${id}/expenses/${expenseId}`),
  },
};
