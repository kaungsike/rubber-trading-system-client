import type { AxiosResponse } from "axios";

import { api } from "@/lib/api";
import type { ApiUser, Paginated } from "@/lib/api-contracts";

import type {
  CreateSaleInput,
  ExpenseInput,
  PaymentInput,
  PaymentMutationResponse,
  Sale,
  SaleExpense,
  SaleListParams,
  SalePayment,
  SalePreview,
  SalePreviewInput,
  SaleVoucher,
  SaleVoucherLanguage,
  StockLot,
  StockLotParams,
  UpdateSaleInput,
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

function saleQuery(params: SaleListParams): string {
  return toQuery({
    q: params.q?.trim(),
    from: params.from,
    to: params.to,
    buyer_id: params.buyer_id,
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

function stockLotQuery(params: StockLotParams): string {
  return toQuery({
    rubber_type_id: params.rubber_type_id,
    seller_id: params.seller_id,
    from: params.from,
    to: params.to,
    voucher_no: params.voucher_no?.trim(),
    q: params.q?.trim(),
    in_stock_only: params.in_stock_only,
    include_empty: params.include_empty,
    sort: params.sort,
    direction: params.direction,
    page: params.page,
    per_page: params.per_page,
  });
}

export const salesApi = {
  users: (perPage = 100) =>
    api.get<Paginated<ApiUser>>(`/users${toQuery({ per_page: perPage })}`),
  stockLots: (params: StockLotParams) =>
    api.get<Paginated<StockLot>>(`/stock/lots${stockLotQuery(params)}`),
  list: (params: SaleListParams) =>
    api.get<Paginated<Sale>>(`/sales${saleQuery(params)}`),
  show: (id: number | string) => api.get<Sale>(`/sales/${id}`),
  preview: (input: SalePreviewInput) =>
    api.post<SalePreview>("/sales/preview", input),
  create: (input: CreateSaleInput) => api.post<Sale>("/sales", input),
  update: (id: number | string, input: UpdateSaleInput) =>
    api.patch<Sale>(`/sales/${id}`, input),
  remove: (id: number | string) => api.delete<null>(`/sales/${id}`),
  restore: (id: number | string) => api.post<Sale>(`/sales/${id}/restore`),
  voucher: (id: number | string, lang: SaleVoucherLanguage) =>
    api.get<SaleVoucher>(`/sales/${id}/voucher${toQuery({ lang })}`),
  voucherPdf: (
    id: number | string,
    locale: SaleVoucherLanguage,
    size: VoucherSize,
  ): Promise<AxiosResponse<Blob>> =>
    api.get<Blob>(
      `/sales/${id}/voucher.pdf${toQuery({ locale, size })}`,
      { responseType: "blob" },
    ),
  payments: {
    list: (id: number | string) =>
      api.get<Paginated<SalePayment>>(`/sales/${id}/payments`),
    create: (id: number | string, input: PaymentInput) =>
      api.post<PaymentMutationResponse>(`/sales/${id}/payments`, input),
    remove: (id: number | string, paymentId: number | string) =>
      api.delete<PaymentMutationResponse>(
        `/sales/${id}/payments/${paymentId}`,
      ),
  },
  expenses: {
    list: (id: number | string) =>
      api.get<Paginated<SaleExpense>>(`/sales/${id}/expenses`),
    create: (id: number | string, input: ExpenseInput) =>
      api.post<SaleExpense>(`/sales/${id}/expenses`, input),
    remove: (id: number | string, expenseId: number | string) =>
      api.delete<null>(`/sales/${id}/expenses/${expenseId}`),
  },
};
