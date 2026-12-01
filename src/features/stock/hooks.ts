"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { stockApi } from "./api";
import type { StockLotsParams } from "./types";

export const stockKeys = {
  all: ["stock"] as const,
  summary: () => ["stock", "summary"] as const,
  valuation: () => ["stock", "valuation"] as const,
  lots: (params: StockLotsParams) => ["stock", "lots", params] as const,
  lotDetail: (id: number | string) => ["stock", "lotDetail", id] as const,
};

export function useStockSummary(enabled = true) {
  return useQuery({
    queryKey: stockKeys.summary(),
    queryFn: () => stockApi.summary().then((response) => response.data),
    enabled,
  });
}

export function useStockValuation(enabled = true) {
  return useQuery({
    queryKey: stockKeys.valuation(),
    queryFn: () => stockApi.valuation().then((response) => response.data),
    enabled,
  });
}

export function useStockLots(params: StockLotsParams, enabled = true) {
  return useQuery({
    queryKey: stockKeys.lots(params),
    queryFn: () => stockApi.lots(params).then((response) => response.data),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useStockLotDetail(id: number | string | null, enabled = true) {
  return useQuery({
    queryKey: id ? stockKeys.lotDetail(id) : ["stock", "lotDetail", null],
    queryFn: () => stockApi.lotDetail(id!).then((response) => response.data),
    enabled: enabled && id !== null,
  });
}