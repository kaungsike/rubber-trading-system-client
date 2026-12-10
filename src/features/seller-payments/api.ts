import { purchasesApi } from "@/features/purchases/api";
import type { Purchase, PurchaseStatus } from "@/features/purchases/types";

import {
  groupOwedSellers,
  sortVouchersOldestFirst,
  type OwedSeller,
  type UnpaidVoucher,
} from "./pay";

function toUnpaidVoucher(purchase: Purchase): UnpaidVoucher {
  return {
    id: purchase.id,
    sellerId: purchase.seller_id,
    sellerName: purchase.seller?.name ?? "—",
    voucherNo: purchase.voucher_no,
    date: purchase.purchase_date,
    totalKs: purchase.total_amount,
    paidKs: purchase.paid_amount,
    remainingKs: purchase.balance,
  };
}

async function fetchAllPurchasesByStatus(
  status: PurchaseStatus,
  sellerId?: string | number,
): Promise<Purchase[]> {
  const purchases: Purchase[] = [];
  let page = 1;

  for (;;) {
    const response = await purchasesApi.list({
      status,
      seller_id: sellerId,
      sort: "purchase_date",
      direction: "asc",
      page,
      per_page: 100,
    });
    const data = response.data;
    purchases.push(...data.items);

    if (data.meta.current_page >= data.meta.last_page) {
      break;
    }
    page += 1;
  }

  return purchases;
}

/**
 * All unpaid/partially-paid vouchers (optionally for one seller), oldest
 * first, with remaining > 0. Derived from the running total of each
 * voucher, so it stays correct after any payment is recorded.
 */
export async function fetchUnpaidVouchers(
  sellerId?: string | number,
): Promise<UnpaidVoucher[]> {
  const [unpaid, partial] = await Promise.all([
    fetchAllPurchasesByStatus("unpaid", sellerId),
    fetchAllPurchasesByStatus("partial", sellerId),
  ]);

  return sortVouchersOldestFirst(
    [...unpaid, ...partial]
      .filter((purchase) => purchase.balance > 0)
      .map(toUnpaidVoucher),
  );
}

/**
 * Sellers still owed money, largest balance first. Derived from the unpaid
 * vouchers themselves: a seller's outstanding balance is exactly the sum of
 * their voucher balances, so no period-bound report is needed (the balances
 * report rejects custom spans over five years, so it cannot answer
 * "all-time" questions).
 */
export async function fetchOwedSellers(): Promise<OwedSeller[]> {
  const vouchers = await fetchUnpaidVouchers();

  const balancesBySeller = new Map<
    string,
    { partyId: string | number; name: string; balanceKs: number }
  >();
  for (const voucher of vouchers) {
    const key = String(voucher.sellerId);
    const entry = balancesBySeller.get(key) ?? {
      partyId: voucher.sellerId,
      name: voucher.sellerName,
      balanceKs: 0,
    };
    entry.balanceKs += voucher.remainingKs;
    balancesBySeller.set(key, entry);
  }

  return groupOwedSellers([...balancesBySeller.values()], vouchers);
}
