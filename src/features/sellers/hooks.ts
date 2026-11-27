"use client";

import { useQuery } from "@tanstack/react-query";

import { sellerApi } from "@/lib/master-data-api";

import { sellerStatementsApi } from "./api";

export const sellerKeys = {
  all: ["sellers"] as const,
  details: () => ["sellers", "detail"] as const,
  detail: (id: number | string) => ["sellers", "detail", id] as const,
  summaries: () => ["sellers", "summary"] as const,
  summary: (id: number | string) => ["sellers", "summary", id] as const,
  statements: () => ["sellers", "statement"] as const,
  statement: (id: number | string, from?: string, to?: string) =>
    ["sellers", "statement", id, from ?? null, to ?? null] as const,
};

export function useSeller(id: number | string, enabled = true) {
  return useQuery({
    queryKey: sellerKeys.detail(id),
    queryFn: () => sellerApi.show(id).then((response) => response.data),
    enabled,
  });
}

export function useSellerSummary(id: number | string, enabled = true) {
  return useQuery({
    queryKey: sellerKeys.summary(id),
    queryFn: () => sellerApi.summary(id).then((response) => response.data),
    enabled,
  });
}

export function useSellerStatement(
  id: number | string,
  from?: string,
  to?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: sellerKeys.statement(id, from, to),
    queryFn: () =>
      sellerStatementsApi.statement(id, from, to).then((response) => response.data),
    enabled,
  });
}
