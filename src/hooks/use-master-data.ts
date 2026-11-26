"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import type {
  ListParams,
  PriceHistoryParams,
} from "@/lib/api-contracts";
import {
  buyersApi,
  dailyPricesApi,
  rubberTypesApi,
  sellersApi,
  settingsApi,
} from "@/lib/master-data-api";

export const queryKeys = {
  settings: ["settings"] as const,
  sellers: (params: ListParams) => ["sellers", params] as const,
  buyers: (params: ListParams) => ["buyers", params] as const,
  rubberTypes: (params: ListParams) => ["rubber-types", params] as const,
  priceGrid: (date: string) => ["daily-prices", "grid", date] as const,
  priceHistory: (params: PriceHistoryParams) =>
    ["daily-prices", "history", params] as const,
  latestPrices: (date?: string) =>
    ["daily-prices", "latest", date ?? null] as const,
};

export function useSettings(enabled = true) {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => settingsApi.get().then((response) => response.data),
    enabled,
  });
}

export function useSellers(params: ListParams) {
  return useQuery({
    queryKey: queryKeys.sellers(params),
    queryFn: () => sellersApi.list(params).then((response) => response.data),
    placeholderData: keepPreviousData,
  });
}

export function useBuyers(params: ListParams) {
  return useQuery({
    queryKey: queryKeys.buyers(params),
    queryFn: () => buyersApi.list(params).then((response) => response.data),
    placeholderData: keepPreviousData,
  });
}

export function useRubberTypes(params: ListParams) {
  return useQuery({
    queryKey: queryKeys.rubberTypes(params),
    queryFn: () =>
      rubberTypesApi.list(params).then((response) => response.data),
    placeholderData: keepPreviousData,
  });
}

export function useDailyPriceGrid(date: string) {
  return useQuery({
    queryKey: queryKeys.priceGrid(date),
    queryFn: () => dailyPricesApi.grid(date).then((response) => response.data),
    enabled: Boolean(date),
  });
}

export function useDailyPriceHistory(params: PriceHistoryParams) {
  return useQuery({
    queryKey: queryKeys.priceHistory(params),
    queryFn: () =>
      dailyPricesApi.history(params).then((response) => response.data),
    placeholderData: keepPreviousData,
  });
}

export function useLatestPrices(date?: string) {
  return useQuery({
    queryKey: queryKeys.latestPrices(date),
    queryFn: () =>
      dailyPricesApi.latest(date).then((response) => response.data),
  });
}
