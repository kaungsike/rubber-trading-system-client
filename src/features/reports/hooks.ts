"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { reportsApi } from "./api";
import type { ReportParams } from "./types";

export const reportKeys = {
  all: ["reports"] as const,
  profit: (params: ReportParams) => ["reports", "profit", params] as const,
  sales: (params: ReportParams) => ["reports", "sales", params] as const,
  purchases: (params: ReportParams) =>
    ["reports", "purchases", params] as const,
  stock: (params: ReportParams) => ["reports", "stock", params] as const,
  balances: (params: ReportParams) => ["reports", "balances", params] as const,
  expenses: (params: ReportParams) => ["reports", "expenses", params] as const,
  rubberTypes: (params: ReportParams) =>
    ["reports", "rubberTypes", params] as const,
  staff: (params: ReportParams) => ["reports", "staff", params] as const,
  lossMaking: (params: ReportParams) =>
    ["reports", "lossMaking", params] as const,
  dashboard: () => ["reports", "dashboard"] as const,
};

export function useProfitReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.profit(params),
    queryFn: () => reportsApi.profit(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useSalesReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.sales(params),
    queryFn: () => reportsApi.sales(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function usePurchasesReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.purchases(params),
    queryFn: () =>
      reportsApi.purchases(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useStockReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.stock(params),
    queryFn: () => reportsApi.stock(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useBalancesReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.balances(params),
    queryFn: () =>
      reportsApi.balances(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useExpensesReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.expenses(params),
    queryFn: () => reportsApi.expenses(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useDashboardReport() {
  return useQuery({
    queryKey: reportKeys.dashboard(),
    queryFn: () =>
      reportsApi.dashboard().then((response) => response.data),
  });
}

export function useRubberTypeReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.rubberTypes(params),
    queryFn: () =>
      reportsApi.rubberTypes(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useStaffReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.staff(params),
    queryFn: () => reportsApi.staff(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useLossMakingSalesReport(params: ReportParams, enabled = true) {
  return useQuery({
    queryKey: reportKeys.lossMaking(params),
    queryFn: () =>
      reportsApi.lossMaking(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}
