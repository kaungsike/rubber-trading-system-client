"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { DocumentPaymentStatusBadge } from "@/components/shared/document-payment-status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate, formatKyats, formatLb } from "@/lib/format";

import { useSalesReport } from "../hooks";
import type {
  ReportLanguage,
  ReportParams,
  SaleDetailRow,
  SaleGroupRow,
} from "../types";
import { CsvExportButton } from "./csv-export-button";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

type SalesGrouping = "day" | "buyer" | "rubber_type";

export function SalesTab({
  periodParams,
  csvLang,
}: {
  periodParams: ReportParams;
  csvLang: ReportLanguage;
}) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const [groupBy, setGroupBy] = useState<SalesGrouping>("day");

  const report = useSalesReport({ ...periodParams, group_by: groupBy });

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

  const groupColumns: DataTableColumn<SaleGroupRow>[] = [
    {
      key: "group",
      header:
        groupBy === "buyer"
          ? t("sales.buyer")
          : groupBy === "rubber_type"
            ? t("sales.rubberType")
            : t("sales.date"),
      cell: (row) => <span className="whitespace-nowrap">{row.group}</span>,
    },
    {
      key: "count",
      header: t("sales.count"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{row.sales_count}</span>,
    },
    {
      key: "weightOut",
      header: t("sales.weightOut"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{formatLb(row.weight_out_lb)}</span>,
    },
    {
      key: "weightSold",
      header: t("sales.weightSold"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{formatLb(row.weight_sold_lb)}</span>,
    },
    {
      key: "shrinkage",
      header: t("sales.shrinkage"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{formatLb(row.shrinkage_lb)}</span>,
    },
    {
      key: "revenue",
      header: t("sales.revenue"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.revenue)}
        </span>
      ),
    },
    {
      key: "cogs",
      header: t("sales.cogs"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.cogs)}
        </span>
      ),
    },
    {
      key: "profit",
      header: t("sales.grossProfit"),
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

  const detailColumns: DataTableColumn<SaleDetailRow>[] = [
    {
      key: "voucher",
      header: t("sales.voucher"),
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
      header: t("sales.date"),
      cell: (row) => <span className="whitespace-nowrap">{formatDate(row.sale_date)}</span>,
    },
    {
      key: "buyer",
      header: t("sales.buyer"),
      cell: (row) => <span className="block max-w-[12rem] truncate">{row.buyer ?? "—"}</span>,
    },
    {
      key: "revenue",
      header: t("sales.revenue"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{formatKyats(row.revenue)}</span>,
    },
    {
      key: "cost",
      header: t("sales.cogs"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{formatKyats(row.cost)}</span>,
    },
    {
      key: "profit",
      header: t("sales.grossProfit"),
      className: "text-right",
      cell: (row) => (
        <span
          className={`tabular-nums ${row.gross_profit < 0 ? "text-destructive" : ""}`}
        >
          {formatKyats(row.gross_profit)}
        </span>
      ),
    },
    {
      key: "status",
      header: tCommon("status"),
      cell: (row) => <DocumentPaymentStatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{t("sales.groupTitle")}</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={groupBy}
              onValueChange={(value) => setGroupBy(value as SalesGrouping)}
            >
              <SelectTrigger
                aria-label={t("sales.groupBy")}
                className="w-40"
                size="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">{t("groupings.day")}</SelectItem>
                <SelectItem value="buyer">{t("sales.buyer")}</SelectItem>
                <SelectItem value="rubber_type">{t("sales.rubberType")}</SelectItem>
              </SelectContent>
            </Select>
            <CsvExportButton
              report="sales"
              params={{ ...periodParams, group_by: groupBy, lang: csvLang }}
              filenameBase="sales"
              label={t("exportCsv")}
              disabled={report.data.items.length === 0}
            />
          </div>
        </CardHeader>
        <CardContent>
          {report.data.items.length === 0 ? (
            <ReportEmpty message={t("empty")} />
          ) : (
            <DataTable
              columns={groupColumns}
              rows={report.data.items}
              rowKey={(row) => row.group}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("sales.detailsTitle")}</CardTitle>
          {report.data.details_total > report.data.details.length ? (
            <p className="text-xs text-muted-foreground">
              {t("detailsLimited", {
                shown: report.data.details.length,
                total: report.data.details_total,
              })}
            </p>
          ) : null}
        </CardHeader>
        <CardContent>
          <DataTable
            columns={detailColumns}
            rows={report.data.details}
            rowKey={(row) => row.id}
            emptyText={t("empty")}
          />
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        {tNav("sales")} · {t("serverSideNote")}
      </p>
    </div>
  );
}
