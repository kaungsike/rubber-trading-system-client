"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, Search } from "lucide-react";

import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatKyats } from "@/lib/format";

import {
  useSeller,
  useSellerStatement,
  useSellerSummary,
} from "../hooks";
import type { SellerStatementEntry } from "../types";

type SellerDetailProps = { id: number | string };

export function SellerDetail({ id }: SellerDetailProps) {
  const t = useTranslations("sellers");
  const tCommon = useTranslations("common");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const sellerQuery = useSeller(id);
  const summaryQuery = useSellerSummary(id);
  const statementQuery = useSellerStatement(id, from || undefined, to || undefined);

  if (sellerQuery.isPending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {tCommon("loading")}
      </p>
    );
  }

  if (sellerQuery.isError || !sellerQuery.data) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("detailTitle")} />
        <Button type="button" variant="outline" asChild>
          <Link href="/sellers">
            <ArrowLeft aria-hidden="true" />
            {t("backToList")}
          </Link>
        </Button>
      </div>
    );
  }

  const seller = sellerQuery.data;
  const summary = summaryQuery.data;
  const statement = statementQuery.data;

  const columns: DataTableColumn<SellerStatementEntry>[] = [
    {
      key: "type",
      header: t("transaction"),
      cell: (row) =>
        row.type === "purchase" ? (
          <Link
            className="font-medium underline-offset-4 hover:underline"
            href={`/purchases/${row.purchase_id}`}
          >
            {t("debit")}
          </Link>
        ) : (
          t("credit")
        ),
    },
    {
      key: "date",
      header: t("date"),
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
      cell: (row) =>
        row.debit > 0 ? formatKyats(row.debit) : "—",
      className: "text-right whitespace-nowrap",
    },
    {
      key: "credit",
      header: t("credit"),
      cell: (row) =>
        row.credit > 0 ? formatKyats(row.credit) : "—",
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
        description={seller.name}
        actions={
          <Button type="button" variant="outline" asChild>
            <Link href="/sellers">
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
            <p className="font-medium">{seller.name}</p>
            <StatusBadge
              isActive={seller.is_active}
              isDeleted={Boolean(seller.deleted_at)}
            />
            <p className="text-muted-foreground">
              {t("phone")}: {seller.phone ?? "—"}
            </p>
            <p className="whitespace-pre-wrap text-muted-foreground">
              {t("address")}: {seller.address ?? "—"}
            </p>
            {seller.note ? (
              <p className="whitespace-pre-wrap text-muted-foreground">
                {t("note")}: {seller.note}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">{t("summary")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryItem
              label={t("totalBought")}
              value={formatKyats(summary?.total_bought ?? 0)}
            />
            <SummaryItem
              label={t("totalPaid")}
              value={formatKyats(summary?.total_paid ?? 0)}
            />
            <SummaryItem
              label={t("outstanding")}
              value={formatKyats(summary?.outstanding_balance ?? 0)}
            />
            <SummaryItem
              label={t("voucherCount")}
              value={String(summary?.voucher_count ?? 0)}
            />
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

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="relative w-full sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="date"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                aria-label={tCommon("from")}
                className="pl-9"
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{tCommon("to")}</p>
              <Input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                aria-label={tCommon("to")}
                className="w-40"
              />
            </div>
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
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SummaryItem
              label={t("openingBalance")}
              value={formatKyats(statement?.opening_balance ?? 0)}
            />
            <SummaryItem
              label={t("closingBalance")}
              value={formatKyats(statement?.totals.closing_balance ?? 0)}
            />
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
                  `${row.type}-${row.purchase_id}-${row.payment_id ?? "none"}`
                }
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium tabular-nums">{value}</p>
    </div>
  );
}
