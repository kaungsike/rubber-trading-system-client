"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { formatKyats } from "@/lib/format";

import { useBalancesReport } from "../hooks";
import type { BalanceRow, ReportLanguage, ReportParams } from "../types";
import { CsvExportButton } from "./csv-export-button";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

function balanceColumns(
  partyLabel: string,
  t: (key: string) => string,
): DataTableColumn<BalanceRow>[] {
  return [
    {
      key: "party",
      header: partyLabel,
      cell: (row) => (
        <span className="block max-w-[14rem] truncate font-medium">
          {row.party ?? "—"}
        </span>
      ),
    },
    {
      key: "vouchers",
      header: t("balances.vouchers"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{row.voucher_count}</span>,
    },
    {
      key: "total",
      header: t("balances.total"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.total_amount)}
        </span>
      ),
    },
    {
      key: "paid",
      header: t("balances.paid"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.paid)}
        </span>
      ),
    },
    {
      key: "balance",
      header: t("balances.balance"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap font-medium tabular-nums">
          {formatKyats(row.balance)}
        </span>
      ),
    },
    {
      key: "age0",
      header: t("balances.age0"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.aging["0_30"])}
        </span>
      ),
    },
    {
      key: "age31",
      header: t("balances.age31"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.aging["31_60"])}
        </span>
      ),
    },
    {
      key: "age61",
      header: t("balances.age61"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatKyats(row.aging["61_plus"])}
        </span>
      ),
    },
  ];
}

export function BalancesTab({
  periodParams,
  csvLang,
}: {
  periodParams: ReportParams;
  csvLang: ReportLanguage;
}) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const [showAll, setShowAll] = useState(false);

  const report = useBalancesReport({ ...periodParams, show_all: showAll });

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

  const payablesColumns = balanceColumns(t("balances.seller"), t);
  const receivablesColumns = balanceColumns(t("balances.buyer"), t);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Checkbox
            id="balances-show-all"
            checked={showAll}
            onCheckedChange={(value) => setShowAll(value === true)}
          />
          <Label htmlFor="balances-show-all" className="text-sm">
            {t("balances.showAll")}
          </Label>
        </div>
        <CsvExportButton
          report="balances"
          params={{ ...periodParams, show_all: showAll, lang: csvLang }}
          filenameBase="balances"
          label={t("exportCsv")}
          disabled={
            report.data.payables.length === 0 &&
            report.data.receivables.length === 0
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("balances.payablesTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {report.data.payables.length === 0 ? (
            <ReportEmpty message={t("empty")} />
          ) : (
            <DataTable
              columns={payablesColumns}
              rows={report.data.payables}
              rowKey={(row) => row.party_id}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("balances.receivablesTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {report.data.receivables.length === 0 ? (
            <ReportEmpty message={t("empty")} />
          ) : (
            <DataTable
              columns={receivablesColumns}
              rows={report.data.receivables}
              rowKey={(row) => row.party_id}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
