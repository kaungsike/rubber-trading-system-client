"use client";

import { useCallback } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { expensesApi } from "./api";
import type { ExpenseInput, ExpenseListParams, UpdateExpenseInput } from "./types";

export const expenseKeys = {
  all: ["expenses"] as const,
  lists: () => ["expenses", "list"] as const,
  list: (params: ExpenseListParams) => ["expenses", "list", params] as const,
  users: () => ["expenses", "users"] as const,
  vouchers: (search: string) => ["expenses", "vouchers", search] as const,
};

function useInvalidateExpenseData() {
  const queryClient = useQueryClient();

  return useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: expenseKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["purchases"] }),
      queryClient.invalidateQueries({ queryKey: ["sales"] }),
      queryClient.invalidateQueries({ queryKey: ["reports"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  }, [queryClient]);
}

export function useExpenses(params: ExpenseListParams) {
  return useQuery({
    queryKey: expenseKeys.list(params),
    queryFn: () => expensesApi.list(params).then((response) => response.data),
    placeholderData: keepPreviousData,
  });
}

export function useExpenseUsers(enabled: boolean) {
  return useQuery({
    queryKey: expenseKeys.users(),
    queryFn: () => expensesApi.users(100).then((response) => response.data),
    enabled,
  });
}

export function useCreateExpense() {
  const invalidate = useInvalidateExpenseData();

  return useMutation({
    mutationFn: (input: ExpenseInput) =>
      expensesApi.create(input).then((response) => response.data),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateExpense(id: number | string) {
  const invalidate = useInvalidateExpenseData();

  return useMutation({
    mutationFn: (input: UpdateExpenseInput) =>
      expensesApi.update(id, input).then((response) => response.data),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteExpense() {
  const invalidate = useInvalidateExpenseData();

  return useMutation({
    mutationFn: (id: number | string) => expensesApi.remove(id),
    onSuccess: () => invalidate(),
  });
}

export function useRestoreExpense() {
  const invalidate = useInvalidateExpenseData();

  return useMutation({
    mutationFn: (id: number | string) =>
      expensesApi.restore(id).then((response) => response.data),
    onSuccess: () => invalidate(),
  });
}
