"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { SummaryCards } from "@/components/shared/summary-cards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatKyats } from "@/lib/format";

import { useExpensesReport } from "../hooks";
import type {
  ExpenseReportRow,
  ReportLanguage,
  ReportParams,
} from "../types";
import { CsvExportButton } from "./csv-export-button";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

type ExpenseGrouping = "category" | "day";

export function ExpensesTab({
  periodParams,
  csvLang,
}: {
  periodParams: ReportParams;
  csvLang: ReportLanguage;
}) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const tExpenses = useTranslations("expenses");
  const [groupBy, setGroupBy] = useState<ExpenseGrouping>("category");

  const report = useExpensesReport({ ...periodParams, group_by: groupBy });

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

  const columns: DataTableColumn<ExpenseReportRow>[] = [
    {
      key: "group",
      header:
        groupBy === "category" ? t("expenses.category") : t("expenses.date"),
      cell: (row) => (
        <span className="whitespace-nowrap">
          {groupBy === "category"
            ? (t.has(`expenseCategories.${row.group}`)
                ? t(`expenseCategories.${row.group}`)
                : row.group_label)
            : row.group_label}
        </span>
      ),
    },
    {
      key: "count",
      header: t("expenses.count"),
      className: "text-right",
      cell: (row) => <span className="tabular-nums">{row.count}</span>,
    },
    {
      key: "amount",
      header: t("expenses.amount"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap font-medium tabular-nums">
          {formatKyats(row.amount)}
        </span>
      ),
    },
  ];

  const general = report.data.link_breakdown.find(
    (row) => row.type === "general",
  );
  const linked = report.data.link_breakdown.find(
    (row) => row.type === "linked",
  );

  return (
    <div className="space-y-6">
      <SummaryCards
        className="sm:grid-cols-3"
        items={[
          {
            key: "total",
            label: t("expenses.total"),
            value: formatKyats(report.data.total.amount),
          },
          {
            key: "general",
            label: tExpenses("general"),
            value: formatKyats(general?.amount ?? 0),
          },
          {
            key: "linked",
            label: tExpenses("linked"),
            value: formatKyats(linked?.amount ?? 0),
          },
        ]}
      />

      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">{t("expenses.title")}</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={groupBy}
              onValueChange={(value) => setGroupBy(value as ExpenseGrouping)}
            >
              <SelectTrigger
                aria-label={t("expenses.groupBy")}
                className="w-36"
                size="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="category">
                  {t("expenses.category")}
                </SelectItem>
                <SelectItem value="day">{t("groupings.day")}</SelectItem>
              </SelectContent>
            </Select>
            <CsvExportButton
              report="expenses"
              params={{ ...periodParams, group_by: groupBy, lang: csvLang }}
              filenameBase="expenses"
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
              columns={columns}
              rows={report.data.items}
              rowKey={(row) => row.group}
              footer={
                <tr>
                  <td className="p-2 font-medium">{t("totals")}</td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {report.data.total.count}
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {formatKyats(report.data.total.amount)}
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
