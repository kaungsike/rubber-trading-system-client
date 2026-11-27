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

import { usePurchasesReport } from "../hooks";
import type {
  PurchaseDetailRow,
  PurchaseGroupRow,
  ReportLanguage,
  ReportParams,
} from "../types";
import { CsvExportButton } from "./csv-export-button";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

type PurchasesGrouping = "day" | "seller" | "rubber_type";

export function PurchasesTab({
  periodParams,
  csvLang,
}: {
  periodParams: ReportParams;
  csvLang: ReportLanguage;
}) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const [groupBy, setGroupBy] = useState<PurchasesGrouping>("day");

  const report = usePurchasesReport({ ...periodParams, group_by: groupBy });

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

  const groupColumns: DataTableColumn<PurchaseGroupRow>[] = [
    {
      key: "group",
      header:
        groupBy === "seller"
          ? t("purchases.seller")
          : groupBy === "rubber_type"
            ? t("purchases.rubberType")
            : t("purchases.date"),
      cell: (row) => <span className="whitespace-nowrap">{row.group}</span>,
    },
    {
      key: "count",
      header: t("purchases.count"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{row.purchase_count}</span>,
    },
    {
      key: "weight",
      header: t("purchases.weight"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{formatLb(row.weight_lb)}</span>,
    },
    {
      key: "amount",
      header: t("purchases.amount"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.amount)}
        </span>
      ),
    },
    {
      key: "paid",
      header: t("purchases.paid"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.paid)}
        </span>
      ),
    },
    {
      key: "balance",
      header: t("purchases.balance"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.balance)}
        </span>
      ),
    },
  ];

  const detailColumns: DataTableColumn<PurchaseDetailRow>[] = [
    {
      key: "voucher",
      header: t("purchases.voucher"),
      cell: (row) => (
        <Link
          className="font-medium whitespace-nowrap underline-offset-4 hover:underline"
          href={`/purchases/${row.id}`}
        >
          {row.voucher_no}
        </Link>
      ),
    },
    {
      key: "date",
      header: t("purchases.date"),
      cell: (row) => (
        <span className="whitespace-nowrap">{formatDate(row.purchase_date)}</span>
      ),
    },
    {
      key: "seller",
      header: t("purchases.seller"),
      cell: (row) => (
        <span className="block max-w-[12rem] truncate">{row.seller ?? "—"}</span>
      ),
    },
    {
      key: "amount",
      header: t("purchases.amount"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatKyats(row.amount)}</span>
      ),
    },
    {
      key: "weight",
      header: t("purchases.weight"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatLb(row.weight)}</span>
      ),
    },
    {
      key: "paid",
      header: t("purchases.paid"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatKyats(row.paid)}</span>
      ),
    },
    {
      key: "balance",
      header: t("purchases.balance"),
      className: "text-right",
      cell: (row) => (
        <span className="tabular-nums">{formatKyats(row.balance)}</span>
      ),
    },
    {
      key: "status",
      header: tCommon("status"),
      cell: (row) => <DocumentPaymentStatusBadge status={row.status} />,
    },
  ];

  const paidNote = report.data.items.find((row) => row.paid_note)?.paid_note;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{t("purchases.groupTitle")}</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={groupBy}
              onValueChange={(value) => setGroupBy(value as PurchasesGrouping)}
            >
              <SelectTrigger
                aria-label={t("purchases.groupBy")}
                className="w-40"
                size="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day">{t("groupings.day")}</SelectItem>
                <SelectItem value="seller">{t("purchases.seller")}</SelectItem>
                <SelectItem value="rubber_type">
                  {t("purchases.rubberType")}
                </SelectItem>
              </SelectContent>
            </Select>
            <CsvExportButton
              report="purchases"
              params={{ ...periodParams, group_by: groupBy, lang: csvLang }}
              filenameBase="purchases"
              label={t("exportCsv")}
              disabled={report.data.items.length === 0}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {report.data.items.length === 0 ? (
            <ReportEmpty message={t("empty")} />
          ) : (
            <DataTable
              columns={groupColumns}
              rows={report.data.items}
              rowKey={(row) => row.group}
            />
          )}
          {paidNote ? (
            <p className="text-xs text-muted-foreground">{paidNote}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("purchases.detailsTitle")}
          </CardTitle>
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
    </div>
  );
}
