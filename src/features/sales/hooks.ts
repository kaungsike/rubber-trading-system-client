"use client";

import { useCallback } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { salesApi } from "./api";
import type {
  CreateSaleInput,
  ExpenseInput,
  PaymentInput,
  SaleListParams,
  SalePreviewInput,
  SaleVoucherLanguage,
  StockLotParams,
  UpdateSaleInput,
} from "./types";

export const saleKeys = {
  all: ["sales"] as const,
  lists: () => ["sales", "list"] as const,
  list: (params: SaleListParams) => ["sales", "list", params] as const,
  details: () => ["sales", "detail"] as const,
  detail: (id: number | string) => ["sales", "detail", id] as const,
  vouchers: () => ["sales", "voucher"] as const,
  voucher: (id: number | string, lang: SaleVoucherLanguage) =>
    ["sales", "voucher", id, lang] as const,
  payments: (id: number | string) => ["sales", "payments", id] as const,
  expenses: (id: number | string) => ["sales", "expenses", id] as const,
  stockLots: (params: StockLotParams) => ["stock", "lots", params] as const,
};

function useInvalidateSaleData() {
  const queryClient = useQueryClient();

  return useCallback(
    async (id?: number | string) => {
      const invalidations = [
        queryClient.invalidateQueries({ queryKey: saleKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["stock"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
        queryClient.invalidateQueries({ queryKey: ["buyers"] }),
      ];

      if (id !== undefined) {
        invalidations.push(
          queryClient.invalidateQueries({ queryKey: saleKeys.detail(id) }),
        );
      }

      await Promise.all(invalidations);
    },
    [queryClient],
  );
}

export function useSales(params: SaleListParams) {
  return useQuery({
    queryKey: saleKeys.list(params),
    queryFn: () => salesApi.list(params).then((response) => response.data),
    placeholderData: keepPreviousData,
  });
}

export function useSale(id: number | string, enabled = true) {
  return useQuery({
    queryKey: saleKeys.detail(id),
    queryFn: () => salesApi.show(id).then((response) => response.data),
    enabled,
  });
}

export function useSaleVoucher(
  id: number | string,
  lang: SaleVoucherLanguage,
  enabled = true,
) {
  return useQuery({
    queryKey: saleKeys.voucher(id, lang),
    queryFn: () => salesApi.voucher(id, lang).then((response) => response.data),
    enabled,
  });
}

export function useStockLots(params: StockLotParams, enabled = true) {
  return useQuery({
    queryKey: saleKeys.stockLots(params),
    queryFn: () =>
      salesApi.stockLots(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function usePreviewSale() {
  return useMutation({
    mutationFn: (input: SalePreviewInput) =>
      salesApi.preview(input).then((response) => response.data),
  });
}

export function useCreateSale() {
  const invalidate = useInvalidateSaleData();

  return useMutation({
    mutationFn: (input: CreateSaleInput) =>
      salesApi.create(input).then((response) => response.data),
    onSuccess: (sale) => invalidate(sale.id),
  });
}

export function useUpdateSale(id: number | string) {
  const invalidate = useInvalidateSaleData();

  return useMutation({
    mutationFn: (input: UpdateSaleInput) =>
      salesApi.update(id, input).then((response) => response.data),
    onSuccess: () => invalidate(id),
  });
}

export function useDeleteSale() {
  const invalidate = useInvalidateSaleData();

  return useMutation({
    mutationFn: (id: number | string) => salesApi.remove(id),
    onSuccess: (_data, id) => invalidate(id),
  });
}

export function useRestoreSale() {
  const invalidate = useInvalidateSaleData();

  return useMutation({
    mutationFn: (id: number | string) =>
      salesApi.restore(id).then((response) => response.data),
    onSuccess: (sale) => invalidate(sale.id),
  });
}

export function useRecordSalePayment(saleId: number | string) {
  const invalidate = useInvalidateSaleData();

  return useMutation({
    mutationFn: (input: PaymentInput) =>
      salesApi.payments
        .create(saleId, input)
        .then((response) => response.data),
    onSuccess: () => invalidate(saleId),
  });
}

export function useDeleteSalePayment(saleId: number | string) {
  const invalidate = useInvalidateSaleData();

  return useMutation({
    mutationFn: (paymentId: number | string) =>
      salesApi.payments.remove(saleId, paymentId),
    onSuccess: () => invalidate(saleId),
  });
}

export function useCreateSaleExpense(saleId: number | string) {
  const invalidate = useInvalidateSaleData();

  return useMutation({
    mutationFn: (input: ExpenseInput) =>
      salesApi.expenses.create(saleId, input),
    onSuccess: () => invalidate(saleId),
  });
}

export function useDeleteSaleExpense(saleId: number | string) {
  const invalidate = useInvalidateSaleData();

  return useMutation({
    mutationFn: (expenseId: number | string) =>
      salesApi.expenses.remove(saleId, expenseId),
    onSuccess: () => invalidate(saleId),
  });
}
