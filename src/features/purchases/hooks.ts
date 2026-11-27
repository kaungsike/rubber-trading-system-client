"use client";

import { useCallback } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { purchasesApi } from "./api";
import type {
  CreatePurchaseInput,
  ExpenseInput,
  PaymentInput,
  PurchaseListParams,
  PurchaseVoucherLanguage,
  UpdatePurchaseInput,
} from "./types";

export const purchaseKeys = {
  all: ["purchases"] as const,
  lists: () => ["purchases", "list"] as const,
  list: (params: PurchaseListParams) => ["purchases", params] as const,
  details: () => ["purchases", "detail"] as const,
  detail: (id: number | string) => ["purchases", "detail", id] as const,
  payments: (id: number | string) => ["purchases", "payments", id] as const,
  expenses: (id: number | string) => ["purchases", "expenses", id] as const,
  vouchers: () => ["purchases", "voucher"] as const,
  voucher: (id: number | string, lang: PurchaseVoucherLanguage) =>
    ["purchases", "voucher", id, lang] as const,
};

function useInvalidatePurchaseData() {
  const queryClient = useQueryClient();

  return useCallback(
    async (id?: number | string) => {
      const invalidations = [
        queryClient.invalidateQueries({ queryKey: purchaseKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["stock"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["reports"] }),
        queryClient.invalidateQueries({ queryKey: ["sellers"] }),
      ];

      if (id !== undefined) {
        invalidations.push(
          queryClient.invalidateQueries({ queryKey: purchaseKeys.detail(id) }),
        );
      }

      await Promise.all(invalidations);
    },
    [queryClient],
  );
}

export function usePurchases(params: PurchaseListParams) {
  return useQuery({
    queryKey: purchaseKeys.list(params),
    queryFn: () => purchasesApi.list(params).then((response) => response.data),
    placeholderData: keepPreviousData,
  });
}

export function usePurchase(id: number | string, enabled = true) {
  return useQuery({
    queryKey: purchaseKeys.detail(id),
    queryFn: () => purchasesApi.show(id).then((response) => response.data),
    enabled,
  });
}

export function usePurchaseVoucher(
  id: number | string,
  lang: PurchaseVoucherLanguage,
  enabled = true,
) {
  return useQuery({
    queryKey: purchaseKeys.voucher(id, lang),
    queryFn: () =>
      purchasesApi.voucher(id, lang).then((response) => response.data),
    enabled,
  });
}

export function useCreatePurchase() {
  const invalidate = useInvalidatePurchaseData();

  return useMutation({
    mutationFn: (input: CreatePurchaseInput) =>
      purchasesApi.create(input).then((response) => response.data),
    onSuccess: (purchase) => invalidate(purchase.id),
  });
}

export function useUpdatePurchase(id: number | string) {
  const invalidate = useInvalidatePurchaseData();

  return useMutation({
    mutationFn: (input: UpdatePurchaseInput) =>
      purchasesApi.update(id, input).then((response) => response.data),
    onSuccess: () => invalidate(id),
  });
}

export function useDeletePurchase() {
  const invalidate = useInvalidatePurchaseData();

  return useMutation({
    mutationFn: (id: number | string) => purchasesApi.remove(id),
    onSuccess: (_data, id) => invalidate(id),
  });
}

export function useRestorePurchase() {
  const invalidate = useInvalidatePurchaseData();

  return useMutation({
    mutationFn: (id: number | string) =>
      purchasesApi.restore(id).then((response) => response.data),
    onSuccess: (purchase) => invalidate(purchase.id),
  });
}

export function useRecordPayment(purchaseId: number | string) {
  const invalidate = useInvalidatePurchaseData();

  return useMutation({
    mutationFn: (input: PaymentInput) =>
      purchasesApi.payments
        .create(purchaseId, input)
        .then((response) => response.data),
    onSuccess: () => invalidate(purchaseId),
  });
}

export function useDeletePayment(purchaseId: number | string) {
  const invalidate = useInvalidatePurchaseData();

  return useMutation({
    mutationFn: (paymentId: number | string) =>
      purchasesApi.payments.remove(purchaseId, paymentId),
    onSuccess: () => invalidate(purchaseId),
  });
}

export function useCreateExpense(purchaseId: number | string) {
  const invalidate = useInvalidatePurchaseData();

  return useMutation({
    mutationFn: (input: ExpenseInput) =>
      purchasesApi.expenses.create(purchaseId, input),
    onSuccess: () => invalidate(purchaseId),
  });
}

export function useDeleteExpense(purchaseId: number | string) {
  const invalidate = useInvalidatePurchaseData();

  return useMutation({
    mutationFn: (expenseId: number | string) =>
      purchasesApi.expenses.remove(purchaseId, expenseId),
    onSuccess: () => invalidate(purchaseId),
  });
}
