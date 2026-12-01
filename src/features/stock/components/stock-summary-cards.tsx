"use client";

import { useTranslations } from "next-intl";

import { Card, CardContent } from "@/components/ui/card";

import { formatKyats, formatLb } from "@/lib/format";
import type { StockSummaryRow, StockGrandTotal } from "@/features/stock/types";

type StockSummaryCardsProps = {
  summary: StockSummaryRow[];
  grandTotal: StockGrandTotal;
  showEmpty: boolean;
};

function getRubberTypeName(rubberType: StockSummaryRow["rubber_type"], locale: string): string {
  return locale === "my" && rubberType.name_my ? rubberType.name_my : rubberType.name_en;
}

export function StockSummaryCards({ summary, grandTotal, showEmpty }: StockSummaryCardsProps) {
  const t = useTranslations("stock");

  const filteredSummary = showEmpty
    ? summary
    : summary.filter((row) => Number(row.remaining_lb) > 0);

  if (filteredSummary.length === 0) {
    return (
      <div className="rounded-md border p-6 text-center">
        <p className="text-muted-foreground">{t("emptyState.noStock")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredSummary.map((row) => {
          const remainingLb = Number(row.remaining_lb);
          const avgCost = remainingLb > 0 ? row.cost_value / remainingLb : 0;

          return (
            <Card key={row.rubber_type.id}>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {getRubberTypeName(row.rubber_type, "en")}
                </p>
                <p className="text-sm text-muted-foreground">
                  {row.rubber_type.code}
                </p>
                <div className="mt-2 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("summary.remainingLb")}</span>
                    <span className="font-medium tabular-nums">{formatLb(row.remaining_lb)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("summary.stockValue")}</span>
                    <span className="font-medium tabular-nums">{formatKyats(row.cost_value)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("summary.lotCount")}</span>
                    <span className="font-medium tabular-nums">{row.lot_count}</span>
                  </div>
                  <div className="flex justify-between border-t pt-1">
                    <span className="text-muted-foreground">{t("summary.avgCostPerLb")}</span>
                    <span className="font-medium tabular-nums">{formatKyats(Math.round(avgCost))} / lb</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border-primary bg-primary/5">
        <CardContent className="p-4">
          <p className="text-xs font-medium text-primary uppercase tracking-wide">{t("summary.grandTotal")}</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("summary.remainingLb")}</span>
              <span className="font-semibold tabular-nums">{formatLb(grandTotal.remaining_lb)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("summary.stockValue")}</span>
              <span className="font-semibold tabular-nums">{formatKyats(grandTotal.cost_value)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("summary.lotCount")}</span>
              <span className="font-semibold tabular-nums">{grandTotal.lot_count}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}