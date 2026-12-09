"use client";

import { useMemo } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { dailyPricesApi } from "@/lib/master-data-api";
import { todayInYangon } from "@/lib/date";

export type LatestPriceItem = {
  rubber_type_id: number | string;
  code: string;
  name_en: string;
  name_my: string;
  price_date: string | null;
  price_per_lb: number | null;
  note: string | null;
};

/**
 * Derive the per-type maps from `/daily-prices/latest` items. A type counts
 * as missing today when it has no price or its latest price is from before
 * today; such a price (if any) is that type's previous price.
 */
export function latestPriceMaps(
  items: LatestPriceItem[] | undefined,
  today: string,
): {
  pricesByType: Map<string, LatestPriceItem | null>;
  missingTypes: Array<{ id: string; name: string }>;
  previousPrices: Map<string, { price: number; date: string } | null>;
} {
  const pricesByType = new Map<string, LatestPriceItem | null>();
  const missingTypes: Array<{ id: string; name: string }> = [];
  const previousPrices = new Map<
    string,
    { price: number; date: string } | null
  >();

  if (items) {
    for (const item of items) {
      pricesByType.set(String(item.rubber_type_id), item);

      if (item.price_per_lb === null || item.price_date !== today) {
        missingTypes.push({
          id: String(item.rubber_type_id),
          name: item.name_my ?? item.name_en,
        });
      }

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

  return { pricesByType, missingTypes, previousPrices };
}

export function useTodayPrices() {
  const today = todayInYangon();

  const latest = useQuery({
    queryKey: ["daily-prices", "latest", today],
    queryFn: () =>
      dailyPricesApi.latest(today).then((response) => response.data),
    placeholderData: keepPreviousData,
  });

  // Memoized: consumers put these maps in effect dependencies, so a fresh
  // Map on every render would reset their state (e.g. wipe typed prices).
  const { pricesByType, missingTypes } = useMemo(
    () => latestPriceMaps(latest.data?.items, today),
    [latest.data, today],
  );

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
  const today = todayInYangon();

  const latest = useQuery({
    queryKey: ["daily-prices", "latest", today],
    queryFn: () =>
      dailyPricesApi.latest(today).then((response) => response.data),
    placeholderData: keepPreviousData,
  });

  const previousPrices = useMemo(
    () => latestPriceMaps(latest.data?.items, today).previousPrices,
    [latest.data, today],
  );

  return {
    isPending: latest.isPending,
    isError: latest.isError,
    previousPrices,
    refetch: latest.refetch,
  };
}
