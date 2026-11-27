"use client";

import { useTranslations } from "next-intl";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatKyats, formatLb } from "@/lib/format";

import { rubberTypeName } from "../chart-data";
import { useStockReport } from "../hooks";
import type {
  ReportLanguage,
  ReportParams,
  StockItemRow,
  StockSummaryRow,
} from "../types";
import { CsvExportButton } from "./csv-export-button";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

export function StockTab({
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

  const report = useStockReport(periodParams);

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

  const summaryColumns: DataTableColumn<StockSummaryRow>[] = [
    {
      key: "type",
      header: t("stock.rubberType"),
      cell: (row) => (
        <span className="whitespace-nowrap">
          {rubberTypeName(
            {
              rubber_type: row.rubber_type,
              rubber_type_id: row.rubber_type.id,
            },
            locale,
          )}
        </span>
      ),
    },
    {
      key: "remaining",
      header: t("stock.remaining"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatLb(row.remaining_lb)}</span>
      ),
    },
    {
      key: "value",
      header: t("stock.costValue"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.cost_value)}
        </span>
      ),
    },
    {
      key: "average",
      header: t("stock.averageCost"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.average_cost_per_lb)}
        </span>
      ),
    },
    {
      key: "lots",
      header: t("stock.lotCount"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{row.lot_count}</span>,
    },
  ];

  const itemColumns: DataTableColumn<StockItemRow>[] = [
    {
      key: "voucher",
      header: t("stock.voucher"),
      cell: (row) => (
        <span className="whitespace-nowrap font-medium">
          {row.purchase_voucher}
        </span>
      ),
    },
    {
      key: "date",
      header: t("stock.purchaseDate"),
      cell: (row) => (
        <span className="whitespace-nowrap">{formatDate(row.purchase_date)}</span>
      ),
    },
    {
      key: "seller",
      header: t("stock.seller"),
      cell: (row) => (
        <span className="block max-w-[12rem] truncate">{row.seller ?? "—"}</span>
      ),
    },
    {
      key: "type",
      header: t("stock.rubberType"),
      cell: (row) => <span className="whitespace-nowrap">{row.rubber_type ?? "—"}</span>,
    },
    {
      key: "weight",
      header: t("stock.weightIn"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatLb(row.weight_in_lb)}</span>
      ),
    },
    {
      key: "remaining",
      header: t("stock.remaining"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatLb(row.remaining_lb)}</span>
      ),
    },
    {
      key: "price",
      header: t("stock.pricePerLb"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatKyats(row.price_per_lb)}</span>
      ),
    },
    {
      key: "value",
      header: t("stock.remainingValue"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.remaining_value)}
        </span>
      ),
    },
    {
      key: "age",
      header: t("stock.age"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{row.age_days}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{t("stock.summaryTitle")}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {t("stock.snapshotNote")}
            </p>
          </div>
          <CsvExportButton
            report="stock"
            params={{ ...periodParams, lang: csvLang }}
            filenameBase="stock"
            label={t("exportCsv")}
            disabled={report.data.summary.length === 0}
          />
        </CardHeader>
        <CardContent>
          {report.data.summary.length === 0 ? (
            <ReportEmpty message={t("empty")} />
          ) : (
            <DataTable
              columns={summaryColumns}
              rows={report.data.summary}
              rowKey={(row) => row.rubber_type.id}
              footer={
                <tr>
                  <td className="p-2 font-medium">{t("totals")}</td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatLb(report.data.grand_total.remaining_lb)}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatKyats(report.data.grand_total.cost_value)}
                  </td>
                  <td className="p-2" />
                  <td className="p-2 text-right font-medium tabular-nums">
                    {report.data.grand_total.lot_count}
                  </td>
                </tr>
              }
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("stock.lotsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={itemColumns}
            rows={report.data.items}
            rowKey={(row) => `${row.purchase_voucher}-${row.purchase_date}-${row.remaining_lb}-${row.price_per_lb}`}
            emptyText={t("empty")}
          />
        </CardContent>
      </Card>
    </div>
  );
}
