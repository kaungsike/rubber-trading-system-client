"use client";

import { useTranslations } from "next-intl";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatKyats, formatLb } from "@/lib/format";

import { hasRubberTypeChartData, mapRubberTypeChart } from "../chart-data";
import { useRubberTypeReport } from "../hooks";
import type {
  ReportLanguage,
  ReportParams,
  RubberTypeReportRow,
} from "../types";
import { CsvExportButton } from "./csv-export-button";
import { RubberTypeProfitChart } from "./report-charts";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function sumWeight(
  rows: RubberTypeReportRow[],
  key: "bought_lb" | "sold_lb" | "weight_out_lb" | "shrinkage_lb",
): string {
  const total = rows.reduce((acc, row) => acc + Number(row[key]), 0);

  return total.toFixed(2);
}

export function RubberTypesTab({
  periodParams,
  csvLang,
  locale,
}: {
  periodParams: ReportParams;
  csvLang: ReportLanguage;
  locale: ReportLanguage;
}) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");

  const report = useRubberTypeReport(periodParams);

  if (report.isPending) {
    return <ReportLoading />;
  }

  if (report.isError || !report.data) {
    return (
      <ReportError
        error={report.error}
        retryLabel={tCommon("retry")}
        onRetry={() => void report.refetch()}
      />
    );
  }

  const { items } = report.data;

  const columns: DataTableColumn<RubberTypeReportRow>[] = [
    {
      key: "type",
      header: t("rubberTypes.rubberType"),
      cell: (row) => (
        <span className="whitespace-nowrap">
          {row.rubber_type
            ? locale === "my"
              ? row.rubber_type.name_my || row.rubber_type.name_en || row.rubber_type.code
              : row.rubber_type.name_en || row.rubber_type.name_my || row.rubber_type.code
            : `#${row.rubber_type_id}`}
        </span>
      ),
    },
    {
      key: "bought",
      header: t("rubberTypes.bought"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{formatLb(row.bought_lb)}</span>,
    },
    {
      key: "sold",
      header: t("rubberTypes.sold"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{formatLb(row.sold_lb)}</span>,
    },
    {
      key: "weightOut",
      header: t("rubberTypes.weightOut"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatLb(row.weight_out_lb)}</span>
      ),
    },
    {
      key: "shrinkage",
      header: t("rubberTypes.shrinkage"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatLb(row.shrinkage_lb)}</span>
      ),
    },
    {
      key: "avgBuy",
      header: t("rubberTypes.averageBuyPrice"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.average_buy_price_per_lb)}
        </span>
      ),
    },
    {
      key: "avgSell",
      header: t("rubberTypes.averageSellPrice"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.average_sell_price_per_lb)}
        </span>
      ),
    },
    {
      key: "revenue",
      header: t("rubberTypes.revenue"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.revenue)}
        </span>
      ),
    },
    {
      key: "cogs",
      header: t("rubberTypes.cogs"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.cogs)}
        </span>
      ),
    },
    {
      key: "grossProfit",
      header: t("rubberTypes.grossProfit"),
      className: "text-right",
      cell: (row) => (
        <span
          className={`whitespace-nowrap tabular-nums ${row.gross_profit < 0 ? "text-destructive" : ""}`}
        >
          {formatKyats(row.gross_profit)}
        </span>
      ),
    },
  ];

  const chartPoints = mapRubberTypeChart(items, locale);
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
  const totalRevenue = sum(items.map((row) => row.revenue));
  const totalCogs = sum(items.map((row) => row.cogs));
  const totalGrossProfit = totalRevenue - totalCogs;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{t("rubberTypes.title")}</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <CsvExportButton
              report="rubberTypes"
              params={{ ...periodParams, lang: csvLang }}
              filenameBase="by-rubber-type"
              label={t("exportCsv")}
              disabled={items.length === 0}
            />
          </div>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <ReportEmpty message={t("empty")} />
          ) : (
            <DataTable
              columns={columns}
              rows={items}
              rowKey={(row) => row.rubber_type_id}
              footer={
                <tr>
                  <td className="p-2 font-medium">{t("totals")}</td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatLb(sumWeight(items, "bought_lb"))}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatLb(sumWeight(items, "sold_lb"))}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatLb(sumWeight(items, "weight_out_lb"))}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatLb(sumWeight(items, "shrinkage_lb"))}
                  </td>
                  <td className="p-2" />
                  <td className="p-2" />
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatKyats(totalRevenue)}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatKyats(totalCogs)}
                  </td>
                  <td
                    className={`p-2 text-right font-medium tabular-nums ${totalGrossProfit < 0 ? "text-destructive" : ""}`}
                  >
                    {formatKyats(totalGrossProfit)}
                  </td>
                </tr>
              }
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("rubberTypes.chartTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {hasRubberTypeChartData(chartPoints) ? (
            <RubberTypeProfitChart points={chartPoints} labels={chartLabels} />
          ) : (
            <ReportEmpty message={t("charts.noData")} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}