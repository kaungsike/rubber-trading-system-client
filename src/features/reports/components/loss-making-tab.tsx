"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatKyats } from "@/lib/format";

import { useLossMakingSalesReport } from "../hooks";
import type {
  LossMakingSaleRow,
  ReportLanguage,
  ReportParams,
} from "../types";
import { CsvExportButton } from "./csv-export-button";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

function sum(rows: LossMakingSaleRow[], key: "revenue" | "cogs" | "linked_costs_total" | "net_profit"): number {
  return rows.reduce((total, row) => total + row[key], 0);
}

export function LossMakingTab({
  periodParams,
  csvLang,
}: {
  periodParams: ReportParams;
  csvLang: ReportLanguage;
}) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");

  const report = useLossMakingSalesReport(periodParams);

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

  const columns: DataTableColumn<LossMakingSaleRow>[] = [
    {
      key: "voucher",
      header: t("lossMaking.voucher"),
      cell: (row) => (
        <Link
          className="font-medium whitespace-nowrap underline-offset-4 hover:underline"
          href={`/sales/${row.id}`}
        >
          {row.voucher_no}
        </Link>
      ),
    },
    {
      key: "date",
      header: t("lossMaking.date"),
      cell: (row) => (
        <span className="whitespace-nowrap">{formatDate(row.sale_date)}</span>
      ),
    },
    {
      key: "buyer",
      header: t("lossMaking.buyer"),
      cell: (row) => (
        <span className="block max-w-[12rem] truncate">{row.buyer ?? "—"}</span>
      ),
    },
    {
      key: "revenue",
      header: t("lossMaking.revenue"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.revenue)}
        </span>
      ),
    },
    {
      key: "cogs",
      header: t("lossMaking.cogs"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.cogs)}
        </span>
      ),
    },
    {
      key: "linkedCosts",
      header: t("lossMaking.linkedCosts"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.linked_costs_total)}
        </span>
      ),
    },
    {
      key: "netProfit",
      header: t("lossMaking.netProfit"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums text-destructive">
          {formatKyats(row.net_profit)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{t("lossMaking.title")}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {t("lossMaking.note")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CsvExportButton
              report="lossMaking"
              params={{ ...periodParams, lang: csvLang }}
              filenameBase="loss-making-sales"
              label={t("exportCsv")}
              disabled={items.length === 0}
            />
          </div>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <ReportEmpty message={t("lossMaking.empty")} />
          ) : (
            <DataTable
              columns={columns}
              rows={items}
              rowKey={(row) => row.id}
              footer={
                <tr>
                  <td className="p-2 font-medium">{t("totals")}</td>
                  <td className="p-2" />
                  <td className="p-2" />
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatKyats(sum(items, "revenue"))}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatKyats(sum(items, "cogs"))}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatKyats(sum(items, "linked_costs_total"))}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums text-destructive">
                    {formatKyats(sum(items, "net_profit"))}
                  </td>
                </tr>
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}