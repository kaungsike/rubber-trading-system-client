import { purchasesApi } from "@/features/purchases/api";
import type { Purchase, PurchaseStatus } from "@/features/purchases/types";
import { reportsApi } from "@/features/reports/api";
import { todayInYangon } from "@/lib/date";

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
 * Sellers still owed money, largest balance first. Balances come from the
 * all-time balances report; unpaid voucher counts and oldest dates come
 * from the unpaid purchases themselves.
 */
export async function fetchOwedSellers(): Promise<OwedSeller[]> {
  const [balances, vouchers] = await Promise.all([
    reportsApi
      .balances({
        period: "custom",
        from: "2000-01-01",
        to: todayInYangon(),
      })
      .then((response) => response.data),
    fetchUnpaidVouchers(),
  ]);

  return groupOwedSellers(
    balances.payables.map((row) => ({
      partyId: row.party_id,
      name: row.party ?? "—",
      balanceKs: row.balance,
    })),
    vouchers,
  );
}
