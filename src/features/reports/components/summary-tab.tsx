"use client";

import { useTranslations } from "next-intl";

import { SummaryCards } from "@/components/shared/summary-cards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatKyats, formatLb } from "@/lib/format";

import {
  hasProfitChartData,
  mapExpenseCategoryChart,
  mapProfitSeries,
} from "../chart-data";
import { useProfitReport } from "../hooks";
import type { ReportGroupBy, ReportLanguage, ReportParams } from "../types";
import { CsvExportButton } from "./csv-export-button";
import {
  ExpenseCategoryChart,
  ProfitTrendChart,
} from "./report-charts";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

const GROUPINGS: Array<Extract<ReportGroupBy, "day" | "week" | "month" | "year">> =
  ["day", "week", "month", "year"];

type SummaryTabProps = {
  periodParams: ReportParams;
  groupBy: Extract<ReportGroupBy, "day" | "week" | "month" | "year">;
  onGroupByChange: (
    value: Extract<ReportGroupBy, "day" | "week" | "month" | "year">,
  ) => void;
  locale: ReportLanguage;
  csvLang: ReportLanguage;
};

export function SummaryTab({
  periodParams,
  groupBy,
  onGroupByChange,
  locale,
  csvLang,
}: SummaryTabProps) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const tExpenses = useTranslations("expenses");

  const profit = useProfitReport({ ...periodParams, group_by: groupBy });

  if (profit.isPending) {
    return <ReportLoading />;
  }

  if (profit.isError || !profit.data) {
    return (
      <ReportError
        error={profit.error}
        retryLabel={tCommon("retry")}
        onRetry={() => void profit.refetch()}
      />
    );
  }

  const { metrics, expenses_by_category: categories, series } = profit.data;

  const negative = (value: number) =>
    value < 0 ? <span className="text-destructive">{formatKyats(value)}</span> : formatKyats(value);

  const points = mapProfitSeries(series, groupBy, locale);
  const categoryLabels: Record<string, string> = {
    transport: tExpenses("categories.transport"),
    labor: tExpenses("categories.labor"),
    loading: tExpenses("categories.loading"),
    other: tExpenses("categories.other"),
  };
  const categoryPoints = mapExpenseCategoryChart(categories, categoryLabels);

  const chartLabels = {
    revenue: t("charts.revenue"),
    expenses: t("charts.expenses"),
    netProfit: t("charts.netProfit"),
    grossProfit: t("charts.grossProfit"),
    amount: t("charts.amount"),
    ks: t("charts.ks"),
    noData: t("charts.noData"),
    category: t("charts.category"),
  };

  return (
    <div className="space-y-6">
      <SummaryCards
        className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        items={[
          {
            key: "totalPurchases",
            label: t("metrics.totalPurchases"),
            value: formatKyats(metrics.total_purchases),
          },
          {
            key: "paidToSellers",
            label: t("metrics.paidToSellers"),
            value: formatKyats(metrics.paid_to_sellers),
          },
          {
            key: "unpaidToSellers",
            label: t("metrics.unpaidToSellers"),
            value: formatKyats(metrics.unpaid_to_sellers),
          },
          {
            key: "totalSales",
            label: t("metrics.totalSales"),
            value: formatKyats(metrics.total_sales),
          },
          {
            key: "receivedFromBuyers",
            label: t("metrics.receivedFromBuyers"),
            value: formatKyats(metrics.received_from_buyers),
          },
          {
            key: "unreceivedFromBuyers",
            label: t("metrics.unreceivedFromBuyers"),
            value: formatKyats(metrics.unreceived_from_buyers),
          },
          {
            key: "cogs",
            label: t("metrics.cogs"),
            value: formatKyats(metrics.cogs),
          },
          {
            key: "expenses",
            label: t("metrics.expenses"),
            value: formatKyats(metrics.expenses),
          },
          {
            key: "grossProfit",
            label: t("metrics.grossProfit"),
            value: negative(metrics.gross_profit),
          },
          {
            key: "netProfit",
            label: t("metrics.netProfit"),
            value: negative(metrics.net_profit),
          },
          {
            key: "grossMargin",
            label: t("metrics.grossMargin"),
            value: `${metrics.gross_margin}%`,
          },
          {
            key: "netMargin",
            label: t("metrics.netMargin"),
            value: `${metrics.net_margin}%`,
          },
          {
            key: "shrinkage",
            label: t("metrics.shrinkage"),
            value: (
              <span className="flex flex-col gap-0.5">
                <span>{formatLb(metrics.shrinkage_lb)}</span>
                <span className="text-xs font-normal text-muted-foreground">
                  {formatKyats(metrics.shrinkage_value)}
                </span>
              </span>
            ),
          },
          {
            key: "weightSold",
            label: t("metrics.weightSold"),
            value: formatLb(metrics.weight_sold_lb),
          },
        ]}
      />

      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{t("summary.profitOverTime")}</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1">
              {GROUPINGS.map((value) => (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={groupBy === value ? "default" : "outline"}
                  onClick={() => onGroupByChange(value)}
                >
                  {t(`groupings.${value}`)}
                </Button>
              ))}
            </div>
            <CsvExportButton
              report="profit"
              params={{ ...periodParams, group_by: groupBy, lang: csvLang }}
              filenameBase="profit"
              label={t("exportCsv")}
              disabled={false}
            />
          </div>
        </CardHeader>
        <CardContent>
          {hasProfitChartData(points) ? (
            <ProfitTrendChart points={points} labels={chartLabels} />
          ) : (
            <ReportEmpty message={t("charts.emptyPeriod")} />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("summary.expensesByCategory")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categories.every((row) => row.amount === 0) ? (
              <ReportEmpty message={t("charts.noData")} />
            ) : (
              <ExpenseCategoryChart
                points={categoryPoints}
                labels={chartLabels}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("summary.categoryTotals")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {categories.map((row) => (
                <li
                  key={row.category}
                  className="flex items-center justify-between gap-3 py-2 text-sm"
                >
                  <span className="min-w-0 truncate">
                    {categoryLabels[row.category] ?? row.category_label}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatKyats(row.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
