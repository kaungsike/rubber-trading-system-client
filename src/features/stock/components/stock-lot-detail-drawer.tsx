"use client";

import { useTranslations } from "next-intl";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { formatKyats, formatLb, formatDate } from "@/lib/format";
import type { StockLotDetail } from "../types";

type StockLotDetailDrawerProps = {
  lot: StockLotDetail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function getRubberTypeName(
  rubberType: StockLotDetail["rubber_type"],
  locale: string
): string {
  return locale === "my" && rubberType.name_my ? rubberType.name_my : rubberType.name_en;
}

function getSellerName(seller: StockLotDetail["seller"]): string {
  return seller?.name ?? "—";
}

function isSellerDeleted(seller: StockLotDetail["seller"]): boolean {
  return Boolean(seller?.deleted_at);
}

export function StockLotDetailDrawer({
  lot,
  open,
  onOpenChange,
}: StockLotDetailDrawerProps) {
  const t = useTranslations("stock");

  if (!lot) {
    return null;
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl lg:max-w-3xl">
        <SheetHeader className="flex flex-row items-center justify-between p-4">
          <SheetTitle className="flex items-center gap-2">
            {t("drawer.title", { voucher: lot.purchase_voucher })}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              className="ml-auto"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </SheetTitle>
        </SheetHeader>

        <div className="space-y-6 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.purchaseVoucher")}</p>
              <p className="font-medium">{lot.purchase_voucher}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.purchaseDate")}</p>
              <p>{formatDate(lot.purchase_date)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.seller")}</p>
              <p className="flex items-center gap-2">
                {getSellerName(lot.seller)}
                {isSellerDeleted(lot.seller) && (
                  <span className="text-xs text-muted-foreground">{t("drawer.deletedTag")}</span>
                )}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.rubberType")}</p>
              <p className="font-medium">{getRubberTypeName(lot.rubber_type, "en")}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.weightIn")}</p>
              <p className="tabular-nums">{formatLb(lot.weight_in_lb)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.remainingLb")}</p>
              <p className="tabular-nums font-medium">{formatLb(lot.remaining_lb)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.buyPrice")}</p>
              <p className="tabular-nums">{formatKyats(lot.price_per_lb)} / lb</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.remainingValue")}</p>
              <p className="tabular-nums font-medium">{formatKyats(lot.remaining_value)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("drawer.age")}</p>
              <p className="tabular-nums">{lot.age_days} {t("drawer.days")}</p>
            </div>
          </div>

          {lot.sale_items.length > 0 ? (
            <div>
              <h4 className="text-sm font-medium mb-3">{t("drawer.saleHistory")}</h4>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("drawer.saleVoucher")}</TableHead>
                    <TableHead>{t("drawer.saleDate")}</TableHead>
                    <TableHead>{t("drawer.buyer")}</TableHead>
                    <TableHead className="text-right">{t("drawer.weightOut")}</TableHead>
                    <TableHead className="text-right">{t("drawer.weightSold")}</TableHead>
                    <TableHead className="text-right">{t("drawer.shrinkage")}</TableHead>
                    <TableHead className="text-right">{t("drawer.sellPrice")}</TableHead>
                    <TableHead className="text-right">{t("drawer.revenue")}</TableHead>
                    <TableHead className="text-right">{t("drawer.cost")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lot.sale_items.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell className="font-medium">
                        <a href={`/sales/${sale.id}`} className="underline-offset-2 hover:underline">
                          {sale.sale_voucher}
                        </a>
                      </TableCell>
                      <TableCell>{formatDate(sale.sale_date)}</TableCell>
                      <TableCell>{sale.buyer ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatLb(sale.weight_out_lb)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatLb(sale.weight_sold_lb)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatLb(sale.shrinkage_lb)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatKyats(sale.sell_price_per_lb)} / lb</TableCell>
                      <TableCell className="text-right tabular-nums">{formatKyats(sale.line_revenue)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatKyats(sale.line_cost)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="rounded-md border p-6 text-center text-muted-foreground">
              {t("drawer.noSales")}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}