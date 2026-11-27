"use client";

import { useQuery } from "@tanstack/react-query";

import { buyerApi } from "@/lib/master-data-api";

import { buyerStatementsApi } from "./api";

export const buyerKeys = {
  all: ["buyers"] as const,
  details: () => ["buyers", "detail"] as const,
  detail: (id: number | string) => ["buyers", "detail", id] as const,
  summaries: () => ["buyers", "summary"] as const,
  summary: (id: number | string) => ["buyers", "summary", id] as const,
  statements: () => ["buyers", "statement"] as const,
  statement: (id: number | string, from?: string, to?: string) =>
    ["buyers", "statement", id, from ?? null, to ?? null] as const,
};

export function useBuyer(id: number | string, enabled = true) {
  return useQuery({
    queryKey: buyerKeys.detail(id),
    queryFn: () => buyerApi.show(id).then((response) => response.data),
    enabled,
  });
}

export function useBuyerSummary(id: number | string, enabled = true) {
  return useQuery({
    queryKey: buyerKeys.summary(id),
    queryFn: () => buyerApi.summary(id).then((response) => response.data),
    enabled,
  });
}

export function useBuyerStatement(
  id: number | string,
  from?: string,
  to?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: buyerKeys.statement(id, from, to),
    queryFn: () =>
      buyerStatementsApi.statement(id, from, to).then((response) => response.data),
    enabled,
  });
}
