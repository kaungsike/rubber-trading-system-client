"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";

import { DataTable } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";

import { formatKyats, formatLb, formatDate } from "@/lib/format";
import type { StockLot } from "../types";

type StockLotsTableProps = {
  lots: StockLot[];
  isLoading?: boolean;
};

function getRubberTypeName(
  rubberType: StockLot["rubber_type"],
  locale: string
): string {
  if (!rubberType) {
    return "—";
  }

  return locale === "my" && rubberType.name_my ? rubberType.name_my : rubberType.name_en;
}

function getSellerName(seller: StockLot["seller"]): string {
  return seller?.name ?? "—";
}

function isSellerDeleted(seller: StockLot["seller"]): boolean {
  return Boolean(seller?.deleted_at);
}

export function StockLotsTable({
  lots,
  isLoading = false,
}: StockLotsTableProps) {
  const t = useTranslations("stock");

  const columns = [
    {
      key: "purchase_voucher",
      header: t("lots.purchaseVoucher"),
      cell: (lot: StockLot) => (
        <Link
          href={`/purchases/${lot.purchase_id}`}
          className="underline-offset-2 hover:underline font-medium"
        >
          {lot.voucher_no ?? "—"}
        </Link>
      ),
    },
    {
      key: "purchase_date",
      header: t("lots.purchaseDate"),
      cell: (lot: StockLot) => (lot.purchase_date ? formatDate(lot.purchase_date) : "—"),
      className: "whitespace-nowrap",
    },
    {
      key: "age_days",
      header: t("lots.age"),
      cell: (lot: StockLot) => {
        const age = lot.age_in_days;

        if (age === null || age === undefined) {
          return <span className="text-muted-foreground">—</span>;
        }

        return (
          <span
            className={
              age > 30
                ? "text-destructive font-medium"
                : "tabular-nums"
            }
          >
            {age} {t("lots.days")}
            {age > 30 && (
              <Badge
                variant="destructive"
                className="ml-1 text-xs"
                aria-label={t("lots.oldStockBadge")}
              >
                <AlertTriangle className="size-2.5 mr-1" aria-hidden="true" />
                {t("lots.oldStock")}
              </Badge>
            )}
          </span>
        );
      },
      className: "whitespace-nowrap",
    },
    {
      key: "seller",
      header: t("lots.seller"),
      cell: (lot: StockLot) => (
        <span className={isSellerDeleted(lot.seller) ? "text-muted-foreground" : ""}>
          {getSellerName(lot.seller)}
          {isSellerDeleted(lot.seller) && (
            <Badge variant="secondary" className="ml-1 text-xs">
              {t("lots.deletedTag")}
            </Badge>
          )}
        </span>
      ),
    },
    {
      key: "rubber_type",
      header: t("lots.rubberType"),
      cell: (lot: StockLot) => (
        <span className="font-medium">
          {getRubberTypeName(lot.rubber_type, "en")}
        </span>
      ),
    },
    {
      key: "weight_in_lb",
      header: t("lots.weightIn"),
      cell: (lot: StockLot) => (
        <span className="tabular-nums">{formatLb(lot.weight_in_lb)}</span>
      ),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "remaining_lb",
      header: t("lots.remainingLb"),
      cell: (lot: StockLot) => (
        <span className="tabular-nums font-medium">{formatLb(lot.remaining_lb)}</span>
      ),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "price_per_lb",
      header: t("lots.pricePerLb"),
      cell: (lot: StockLot) => (
        <span className="tabular-nums">{formatKyats(lot.price_per_lb)} / lb</span>
      ),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "remaining_value",
      header: t("lots.remainingValue"),
      cell: (lot: StockLot) => (
        <span className="tabular-nums font-medium">{formatKyats(lot.remaining_value)}</span>
      ),
      className: "text-right whitespace-nowrap",
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={lots}
      rowKey={(lot) => lot.id}
      isLoading={isLoading}
      emptyText={t("lots.noLots")}
    />
  );
}