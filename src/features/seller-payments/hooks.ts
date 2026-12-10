"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchOwedSellers, fetchUnpaidVouchers } from "./api";

export const sellerPaymentKeys = {
  owed: () => ["pay-sellers", "owed"] as const,
  vouchers: (sellerId: number | string) =>
    ["pay-sellers", "vouchers", sellerId] as const,
};

export function useOwedSellers() {
  return useQuery({
    queryKey: sellerPaymentKeys.owed(),
    queryFn: fetchOwedSellers,
  });
}

export function useSellerUnpaidVouchers(sellerId: number | string) {
  return useQuery({
    queryKey: sellerPaymentKeys.vouchers(sellerId),
    queryFn: () => fetchUnpaidVouchers(sellerId),
  });
}
