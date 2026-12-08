"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { reportsApi } from "@/features/reports/api";
import type { ReportParams } from "@/features/reports/types";
import { reportKeys } from "@/features/reports/hooks";

export function useTodayPurchasesByType() {
  return useQuery({
    queryKey: reportKeys.purchases({ period: "today", group_by: "rubber_type" }),
    queryFn: () =>
      reportsApi.purchases({ period: "today", group_by: "rubber_type" }).then(
        (response) => response.data,
      ),
    placeholderData: keepPreviousData,
  });
}

export function useSellersWithUnpaid() {
  return useQuery({
    queryKey: reportKeys.balances({ period: "today" }),
    queryFn: () =>
      reportsApi.balances({ period: "today" }).then((response) => response.data),
    placeholderData: keepPreviousData,
  });
}