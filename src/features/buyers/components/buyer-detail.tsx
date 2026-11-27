"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { DateRangeFields } from "@/components/shared/date-range-fields";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { SummaryCard } from "@/components/shared/summary-cards";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dateRangePreset } from "@/lib/date";
import { formatKyats } from "@/lib/format";

import { useBuyer, useBuyerStatement, useBuyerSummary } from "../hooks";
import type { BuyerStatementEntry } from "../types";

type BuyerDetailProps = { id: number | string };

export function BuyerDetail({ id }: BuyerDetailProps) {
  const t = useTranslations("buyers");
  const tCommon = useTranslations("common");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const buyerQuery = useBuyer(id);
  const summaryQuery = useBuyerSummary(id);
  const statementQuery = useBuyerStatement(id, from || undefined, to || undefined);

  if (buyerQuery.isPending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {tCommon("loading")}
      </p>
    );
  }

  if (buyerQuery.isError || !buyerQuery.data) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("detailTitle")} />
        <Button type="button" variant="outline" asChild>
          <Link href="/buyers">
            <ArrowLeft aria-hidden="true" />
            {t("backToList")}
          </Link>
        </Button>
      </div>
    );
  }

  const buyer = buyerQuery.data;
  const summary = summaryQuery.data;
  const statement = statementQuery.data;
  const dateLabel = t.has("date") ? t("date") : t("dateFilter");

  const columns: DataTableColumn<BuyerStatementEntry>[] = [
    {
      key: "type",
      header: t("transaction"),
      cell: (row) =>
        row.type === "sale" && row.sale_id != null ? (
          <Link
            className="font-medium underline-offset-4 hover:underline"
            href={`/sales/${row.sale_id}`}
          >
            {t("sale")}
          </Link>
        ) : (
          t("payment")
        ),
    },
    {
      key: "date",
      header: dateLabel,
      cell: (row) => row.date,
    },
    {
      key: "reference",
      header: t("reference"),
      cell: (row) => row.reference ?? "—",
    },
    {
      key: "debit",
      header: t("debit"),
      cell: (row) => (row.debit > 0 ? formatKyats(row.debit) : "—"),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "credit",
      header: t("credit"),
      cell: (row) => (row.credit > 0 ? formatKyats(row.credit) : "—"),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "balance",
      header: t("runningBalance"),
      cell: (row) =>
        row.balance === undefined ? "—" : formatKyats(row.balance),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "note",
      header: t("note"),
      cell: (row) => row.note ?? row.method_label ?? "—",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("detailTitle")}
        description={buyer.name}
        actions={
          <Button type="button" variant="outline" asChild>
            <Link href="/buyers">
              <ArrowLeft aria-hidden="true" />
              {t("backToList")}
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("name")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-medium">{buyer.name}</p>
            <StatusBadge
              isActive={buyer.is_active}
              isDeleted={Boolean(buyer.deleted_at)}
            />
            {buyer.company_name ? (
              <p className="text-muted-foreground">
                {t("companyName")}: {buyer.company_name}
              </p>
            ) : null}
            <p className="text-muted-foreground">
              {t("phone")}: {buyer.phone ?? "—"}
            </p>
            <p className="whitespace-pre-wrap text-muted-foreground">
              {t("address")}: {buyer.address ?? "—"}
            </p>
            {buyer.note ? (
              <p className="whitespace-pre-wrap text-muted-foreground">
                {t("note")}: {buyer.note}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">{t("summary")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label={t("totalSold")}>
              {formatKyats(summary?.total_sold ?? 0)}
            </SummaryCard>
            <SummaryCard label={t("totalReceived")}>
              {formatKyats(summary?.total_received ?? 0)}
            </SummaryCard>
            <SummaryCard label={t("outstanding")}>
              {formatKyats(summary?.outstanding_balance ?? 0)}
            </SummaryCard>
            <SummaryCard label={t("voucherCount")}>
              {String(summary?.voucher_count ?? 0)}
            </SummaryCard>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("statement")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("statementDescription")}
          </p>

          <DateRangeFields
            from={from}
            to={to}
            onFromChange={setFrom}
            onToChange={setTo}
            onPreset={(preset) => {
              const range = dateRangePreset(preset);

              setFrom(range.from);
              setTo(range.to);
            }}
            label={t("dateFilter")}
          />

          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
          >
            {tCommon("clearFilters")}
          </Button>

          <div className="grid gap-3 sm:grid-cols-2">
            <SummaryCard label={t("openingBalance")}>
              {formatKyats(statement?.opening_balance ?? 0)}
            </SummaryCard>
            <SummaryCard label={t("closingBalance")}>
              {formatKyats(statement?.totals.closing_balance ?? 0)}
            </SummaryCard>
          </div>

          {statementQuery.isPending ? (
            <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>
          ) : statementQuery.isError || !statement ? (
            <p className="text-sm text-muted-foreground">
              {tCommon("noData")}
            </p>
          ) : statement.entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noStatement")}</p>
          ) : (
            <div className="overflow-x-auto">
              <DataTable
                columns={columns}
                rows={statement.entries}
                rowKey={(row) =>
                  `${row.type}-${row.sale_id ?? "none"}-${row.payment_id ?? "none"}`
                }
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
