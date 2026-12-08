"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { dailyPricesApi } from "@/lib/master-data-api";
import type { DailyPriceCell, DailyPriceGrid } from "@/lib/api-contracts";

export type LatestPriceItem = {
  rubber_type_id: number | string;
  code: string;
  name_en: string;
  name_my: string;
  price_date: string | null;
  price_per_lb: number | null;
  note: string | null;
};

export function useTodayPrices() {
  const today = new Date().toISOString().split("T")[0];

  const latest = useQuery({
    queryKey: ["daily-prices", "latest", today],
    queryFn: () =>
      dailyPricesApi.latest(today).then((response) => response.data),
    placeholderData: keepPreviousData,
  });

  const pricesByType = new Map<string, LatestPriceItem | null>();

  if (latest.data?.items) {
    for (const item of latest.data.items) {
      pricesByType.set(String(item.rubber_type_id), item);
    }
  }

  const missingTypes: Array<{ id: string; name: string }> = [];
  if (latest.data?.items) {
    for (const item of latest.data.items) {
      if (item.price_per_lb === null || item.price_date !== today) {
        missingTypes.push({
          id: String(item.rubber_type_id),
          name: item.name_my ?? item.name_en,
        });
      }
    }
  }

  return {
    isPending: latest.isPending,
    isError: latest.isError,
    pricesByType,
    missingTypes,
    latestDate: latest.data?.as_of ?? today,
    refetch: latest.refetch,
  };
}

export function usePreviousDayPrices() {
  const today = new Date().toISOString().split("T")[0];

  const latest = useQuery({
    queryKey: ["daily-prices", "latest", today],
    queryFn: () =>
      dailyPricesApi.latest(today).then((response) => response.data),
    placeholderData: keepPreviousData,
  });

  const previousPrices = new Map<
    string,
    { price: number; date: string } | null
  >();

  if (latest.data?.items) {
    for (const item of latest.data.items) {
      if (
        item.price_per_lb !== null &&
        item.price_date &&
        item.price_date !== today
      ) {
        previousPrices.set(String(item.rubber_type_id), {
          price: item.price_per_lb,
          date: item.price_date,
        });
      }
    }
  }

  return {
    isPending: latest.isPending,
    isError: latest.isError,
    previousPrices,
    refetch: latest.refetch,
  };
}