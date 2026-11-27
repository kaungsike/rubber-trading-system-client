"use client";

import { useTranslations } from "next-intl";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatKyats } from "@/lib/format";

import { useStaffReport } from "../hooks";
import type {
  ReportLanguage,
  ReportParams,
  UserMetric,
  UserReportRow,
} from "../types";
import { CsvExportButton } from "./csv-export-button";
import { ReportEmpty, ReportError, ReportLoading } from "./report-status";

function metricCell(metric: UserMetric) {
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className="tabular-nums">{metric.count}</span>
      <span className="text-xs font-normal text-muted-foreground">
        {formatKyats(metric.value)}
      </span>
    </span>
  );
}

function sumMetric(rows: UserReportRow[], key: "purchases" | "sales" | "payments" | "expenses"): UserMetric {
  return rows.reduce(
    (acc, row) => ({
      count: acc.count + row[key].count,
      value: acc.value + row[key].value,
    }),
    { count: 0, value: 0 },
  );
}

export function StaffTab({
  periodParams,
  csvLang,
}: {
  periodParams: ReportParams;
  csvLang: ReportLanguage;
}) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");

  const report = useStaffReport(periodParams);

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

  const columns: DataTableColumn<UserReportRow>[] = [
    {
      key: "user",
      header: t("staff.user"),
      cell: (row) => (
        <span className="flex flex-col">
          <span className="whitespace-nowrap font-medium">
            {row.user?.name ?? `#${row.user_id}`}
          </span>
          {row.user ? (
            <span className="text-xs font-normal text-muted-foreground">
              {row.user.role === "owner" ? t("staff.roleOwner") : t("staff.roleAccountant")}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: "purchases",
      header: t("staff.purchases"),
      className: "text-right",
      cell: (row) => metricCell(row.purchases),
    },
    {
      key: "sales",
      header: t("staff.sales"),
      className: "text-right",
      cell: (row) => metricCell(row.sales),
    },
    {
      key: "payments",
      header: t("staff.payments"),
      className: "text-right",
      cell: (row) => metricCell(row.payments),
    },
    {
      key: "expenses",
      header: t("staff.expenses"),
      className: "text-right",
      cell: (row) => metricCell(row.expenses),
    },
  ];

  const totals = {
    purchases: sumMetric(items, "purchases"),
    sales: sumMetric(items, "sales"),
    payments: sumMetric(items, "payments"),
    expenses: sumMetric(items, "expenses"),
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{t("staff.title")}</CardTitle>
            <p className="text-xs text-muted-foreground">{t("staff.note")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CsvExportButton
              report="staff"
              params={{ ...periodParams, lang: csvLang }}
              filenameBase="by-user"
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
              rowKey={(row) => row.user_id}
              footer={
                <tr>
                  <td className="p-2 font-medium">{t("totals")}</td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {totals.purchases.count}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      {formatKyats(totals.purchases.value)}
                    </span>
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {totals.sales.count}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      {formatKyats(totals.sales.value)}
                    </span>
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {totals.payments.count}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      {formatKyats(totals.payments.value)}
                    </span>
                  </td>
                  <td className="p-2 text-right font-medium tabular-nums">
                    {totals.expenses.count}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      {formatKyats(totals.expenses.value)}
                    </span>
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