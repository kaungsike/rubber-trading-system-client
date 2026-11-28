"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  FileDown,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { DocumentPaymentStatusBadge } from "@/components/shared/document-payment-status-badge";
import { DocumentPaymentDialog } from "@/components/shared/document-payment-dialog";
import { DocumentExpenseDialog } from "@/components/shared/document-expense-dialog";
import { HelpTip } from "@/components/shared/help-tip";
import { PageHeader } from "@/components/shared/page-header";
import { SummaryCard } from "@/components/shared/summary-cards";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-store";
import {
  expenseCategoryValue,
  type ValidationMessages,
} from "@/lib/document-schemas";
import { apiErrorCode } from "@/lib/form-errors";
import { formatKyats, formatLb } from "@/lib/format";

import {
  useCreateSaleExpense,
  useDeleteSaleExpense,
  useDeleteSalePayment,
  useDeleteSale,
  useRecordSalePayment,
  useRestoreSale,
  useSale,
} from "../hooks";
import type { SaleExpense, SaleItem, SalePayment } from "../types";

type PendingDelete =
  | { kind: "sale" }
  | { kind: "payment"; payment: SalePayment }
  | { kind: "expense"; expense: SaleExpense };

type SaleDetailProps = { id: number | string };

export function SaleDetail({ id }: SaleDetailProps) {
  const t = useTranslations("sales");
  const tCommon = useTranslations("common");
  const tPayments = useTranslations("payments");
  const tExpenses = useTranslations("expenses");
  const tValidation = useTranslations("validation");
  const tHelp = useTranslations("help");
  const { role } = useAuth();
  const isOwner = role === "owner";

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);

  const saleQuery = useSale(id);
  const sale = saleQuery.data;

  const recordPayment = useRecordSalePayment(id);
  const deletePayment = useDeleteSalePayment(id);
  const createExpense = useCreateSaleExpense(id);
  const deleteExpense = useDeleteSaleExpense(id);
  const deleteSale = useDeleteSale();
  const restoreSale = useRestoreSale();

  const validationMessages = useMemo<ValidationMessages>(
    () => ({
      required: tValidation("required"),
      invalidMoney: tValidation("invalidMoney"),
      invalidWeight: tValidation("invalidWeight"),
      positive: tValidation("positive"),
      referenceRequired: tValidation("referenceRequired"),
      noteRequired: tValidation("noteRequired"),
      maxItems: tValidation("maxItems"),
      overpayment: tValidation("overpayment"),
    }),
    [tValidation],
  );

  const itemColumns: DataTableColumn<SaleItem>[] = [
    {
      key: "lot",
      header: t("lot"),
      cell: (row) =>
        row.lot?.voucher_no ? (
          <Link
            className="whitespace-nowrap underline-offset-4 hover:underline"
            href={`/purchases?q=${encodeURIComponent(row.lot.voucher_no)}`}
          >
            {row.lot.voucher_no}
          </Link>
        ) : (
          String(row.purchase_item_id)
        ),
    },
    {
      key: "purchaseDate",
      header: t("purchaseDate"),
      cell: (row) => row.lot?.purchase_date ?? "—",
    },
    {
      key: "rubberType",
      header: t("rubberType"),
      cell: (row) => row.rubber_type?.name_en ?? "—",
    },
    {
      key: "weightOut",
      header: t("weightOut"),
      cell: (row) => formatLb(row.weight_out_lb),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "weightSold",
      header: t("weightSold"),
      cell: (row) => formatLb(row.weight_sold_lb),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "shrinkage",
      header: t("shrinkage"),
      cell: (row) => formatLb(row.shrinkage_lb),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "buyPrice",
      header: t("buyPrice"),
      cell: (row) => formatKyats(row.lot?.price_per_lb ?? 0),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "sellPrice",
      header: t("sellPrice"),
      cell: (row) => formatKyats(row.sell_price_per_lb),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "revenue",
      header: t("lineRevenue"),
      cell: (row) => formatKyats(row.line_revenue),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "cost",
      header: t("lineCost"),
      cell: (row) => formatKyats(row.line_cost),
      className: "text-right whitespace-nowrap",
    },
  ];

  const paymentColumns: DataTableColumn<SalePayment>[] = [
    {
      key: "date",
      header: t("date"),
      cell: (row) => row.payment_date,
    },
    {
      key: "amount",
      header: tPayments("amount"),
      cell: (row) => formatKyats(row.amount),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "method",
      header: tPayments("method"),
      cell: (row) => row.method_label ?? row.method,
    },
    {
      key: "reference",
      header: t("reference"),
      cell: (row) => row.reference ?? "—",
    },
    {
      key: "note",
      header: t("note"),
      cell: (row) => row.note ?? "—",
    },
    {
      key: "createdBy",
      header: t("preparedBy"),
      cell: (row) => row.created_by_name ?? "—",
    },
    ...(isOwner && !sale?.deleted_at
      ? [
          {
            key: "actions",
            header: tCommon("actions"),
            className: "text-right",
            cell: (row: SalePayment) => (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${tCommon("delete")} ${row.id}`}
                title={tCommon("delete")}
                onClick={() => setPendingDelete({ kind: "payment", payment: row })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            ),
          },
        ]
      : []),
  ];

  const expenseColumns: DataTableColumn<SaleExpense>[] = [
    {
      key: "date",
      header: t("date"),
      cell: (row) => row.expense_date,
    },
    {
      key: "category",
      header: tExpenses("category"),
      cell: (row) => row.category_label ?? row.category,
    },
    {
      key: "amount",
      header: tPayments("amount"),
      cell: (row) => formatKyats(row.amount),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "note",
      header: t("note"),
      cell: (row) => row.note ?? "—",
    },
    ...(isOwner && !sale?.deleted_at
      ? [
          {
            key: "actions",
            header: tCommon("actions"),
            className: "text-right",
            cell: (row: SaleExpense) => (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${tCommon("delete")} ${row.id}`}
                title={tCommon("delete")}
                onClick={() => setPendingDelete({ kind: "expense", expense: row })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            ),
          },
        ]
      : []),
  ];

  async function confirmDelete() {
    if (!pendingDelete || !sale) {
      return;
    }

    setBlockedReason(null);

    try {
      if (pendingDelete.kind === "sale") {
        await deleteSale.mutateAsync(sale.id);
        toast.success(t("deleted"));
      } else if (pendingDelete.kind === "payment") {
        await deletePayment.mutateAsync(pendingDelete.payment.id);
        toast.success(tPayments("deleted"));
      } else {
        await deleteExpense.mutateAsync(pendingDelete.expense.id);
        toast.success(tExpenses("deleted"));
      }

      setPendingDelete(null);
    } catch (error) {
      const code = apiErrorCode(error);

      if (code === "document_has_payments") {
        setBlockedReason(t("errors.saleHasPayments"));
      } else if (code === "insufficient_stock") {
        setBlockedReason(t("errors.insufficientStock"));
      } else if (code === "invalid_state") {
        setBlockedReason(t("errors.invalidState"));
      } else if (code === "forbidden") {
        setBlockedReason(t("errors.forbidden"));
      }
    }
  }

  async function restore() {
    if (!sale) {
      return;
    }

    setBlockedReason(null);

    try {
      await restoreSale.mutateAsync(sale.id);
      toast.success(t("restored"));
    } catch (error) {
      const code = apiErrorCode(error);

      if (code === "invalid_state" || code === "insufficient_stock") {
        setBlockedReason(t("errors.restoreFailed"));
      } else if (code === "forbidden") {
        setBlockedReason(t("errors.forbidden"));
      }
    }
  }

  if (saleQuery.isPending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {tCommon("loading")}
      </p>
    );
  }

  if (saleQuery.isError || !sale) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("detailTitle")} />
        <Button type="button" variant="outline" asChild>
          <Link href="/sales">
            <ArrowLeft aria-hidden="true" />
            {t("backToList")}
          </Link>
        </Button>
      </div>
    );
  }

  const paymentDialog = paymentDialogOpen ? (
    <DocumentPaymentDialog
      balance={sale.balance}
      validationMessages={validationMessages}
      isPending={recordPayment.isPending}
      labels={{
        title: tPayments("addPayment"),
        date: t("date"),
        amount: tPayments("amount"),
        method: tPayments("method"),
        reference: t("reference"),
        note: t("note"),
        submit: tPayments("submit"),
        submitting: tPayments("submitting"),
        overpayment: tPayments("overpayment"),
        cancel: tCommon("cancel"),
        methodLabels: {
          cash: tPayments("methodLabels.cash"),
          bankTransfer: tPayments("methodLabels.bankTransfer"),
          other: tPayments("methodLabels.other"),
        },
      }}
      onClose={() => setPaymentDialogOpen(false)}
      onSubmit={async (input) => {
        await recordPayment.mutateAsync(input);
        toast.success(tPayments("saved"));
      }}
    />
  ) : null;

  const expenseDialog = expenseDialogOpen ? (
    <DocumentExpenseDialog
      validationMessages={validationMessages}
      labels={{
        title: tExpenses("addCost"),
        date: t("date"),
        category: tExpenses("category"),
        amount: tPayments("amount"),
        note: t("note"),
        submit: tExpenses("submit"),
        submitting: tExpenses("submitting"),
        cancel: tCommon("cancel"),
        categoryLabels: {
          transport: tExpenses("categories.transport"),
          labor: tExpenses("categories.labor"),
          loading: tExpenses("categories.loading"),
          other: tExpenses("categories.other"),
        },
      }}
      onClose={() => setExpenseDialogOpen(false)}
      onSubmit={async (input) => {
        await createExpense.mutateAsync({
          ...input,
          category: expenseCategoryValue(input.category),
        });
        toast.success(tExpenses("saved"));
      }}
    />
  ) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={sale.voucher_no}
        description={`${t("date")}: ${sale.sale_date}`}
        actions={
          <>
            <Button type="button" variant="outline" asChild>
              <Link href="/sales">
                <ArrowLeft aria-hidden="true" />
                {t("backToList")}
              </Link>
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href={`/sales/${sale.id}/print`}>
                <Printer aria-hidden="true" />
                {t("printVoucher")}
              </Link>
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href={`/sales/${sale.id}/print?pdf=1`}>
                <FileDown aria-hidden="true" />
                {t("downloadPdf")}
              </Link>
            </Button>
            {!sale.deleted_at ? (
              <Button type="button" variant="outline" asChild>
                <Link href={`/sales/${sale.id}/edit`}>
                  <Pencil aria-hidden="true" />
                  {tCommon("edit")}
                </Link>
              </Button>
            ) : null}
            {isOwner && sale.deleted_at ? (
              <Button type="button" variant="outline" onClick={() => void restore()}>
                <RotateCcw aria-hidden="true" />
                {tCommon("restore")}
              </Button>
            ) : null}
            {isOwner && !sale.deleted_at ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => setPendingDelete({ kind: "sale" })}
              >
                <Trash2 aria-hidden="true" />
                {tCommon("delete")}
              </Button>
            ) : null}
          </>
        }
      />

      {blockedReason ? (
        <p className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {blockedReason}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label={t("totalRevenue")}>{formatKyats(sale.total_revenue)}</SummaryCard>
        <SummaryCard label={t("totalCost")}>{formatKyats(sale.total_cost)}</SummaryCard>
        <SummaryCard
          label={
            <HelpTip
              label={t("grossProfit")}
              helpText={tHelp("tooltip.grossProfit")}
            />
          }
        >
          {formatKyats(sale.gross_profit)}
        </SummaryCard>
        <SummaryCard
          label={
            <HelpTip
              label={t("netProfit")}
              helpText={tHelp("tooltip.netProfit")}
            />
          }
        >
          {formatKyats(sale.net_profit)}
        </SummaryCard>
        <SummaryCard label={t("paid")}>{formatKyats(sale.paid_amount)}</SummaryCard>
        <SummaryCard label={t("balance")}>{formatKyats(sale.balance)}</SummaryCard>
        <SummaryCard
          label={
            <HelpTip
              label={t("totalWeightOut")}
              helpText={tHelp("tooltip.weightOut")}
            />
          }
        >
          {formatLb(sale.total_weight_out_lb)}
        </SummaryCard>
        <SummaryCard
          label={
            <HelpTip
              label={t("totalWeightSold")}
              helpText={tHelp("tooltip.weightSold")}
            />
          }
        >
          {formatLb(sale.total_weight_sold_lb)}
        </SummaryCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("buyer")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {sale.buyer ? (
              <Link
                className="font-medium underline-offset-4 hover:underline"
                href={`/buyers/${sale.buyer.id}`}
              >
                {sale.buyer.name}
              </Link>
            ) : (
              <p className="font-medium">—</p>
            )}
            {sale.buyer?.company_name ? (
              <p className="text-muted-foreground">{sale.buyer.company_name}</p>
            ) : null}
            {sale.buyer?.phone ? (
              <p className="text-muted-foreground">{sale.buyer.phone}</p>
            ) : null}
            <DocumentPaymentStatusBadge
              status={sale.status}
              isDeleted={Boolean(sale.deleted_at)}
            />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">{t("details")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
            <p>
              <HelpTip
                label={t("shrinkage")}
                helpText={tHelp("tooltip.shrinkage")}
              />:
              {formatLb(sale.total_shrinkage_lb)}
            </p>
            <p>
              <span className="text-muted-foreground">{t("linkedCosts")}: </span>
              {formatKyats(sale.linked_costs_total)}
            </p>
            <p>
              <span className="text-muted-foreground">{t("preparedBy")}: </span>
              {sale.created_by_name ?? "—"}
            </p>
            <p>
              <span className="text-muted-foreground">{t("itemsCount")}: </span>
              {sale.items_count ?? sale.items?.length ?? 0}
            </p>
            {sale.note ? (
              <p className="sm:col-span-2 whitespace-pre-wrap">
                <span className="text-muted-foreground">{t("note")}: </span>
                {sale.note}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("items")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <DataTable
              columns={itemColumns}
              rows={sale.items ?? []}
              rowKey={(row) => row.id ?? row.purchase_item_id}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">{tPayments("title")}</CardTitle>
          {!sale.deleted_at && sale.balance > 0 ? (
            <Button type="button" size="sm" onClick={() => setPaymentDialogOpen(true)}>
              <Plus aria-hidden="true" />
              {tPayments("addPayment")}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <DataTable
              columns={paymentColumns}
              rows={sale.payments ?? []}
              rowKey={(row) => row.id}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">{t("costsTitle")}</CardTitle>
          {!sale.deleted_at ? (
            <Button type="button" size="sm" onClick={() => setExpenseDialogOpen(true)}>
              <Plus aria-hidden="true" />
              {tExpenses("addCost")}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <DataTable
              columns={expenseColumns}
              rows={sale.expenses ?? []}
              rowKey={(row) => row.id}
            />
          </div>
        </CardContent>
      </Card>

      {paymentDialog}
      {expenseDialog}

      {pendingDelete ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setPendingDelete(null);
            }
          }}
          destructive
          title={
            pendingDelete.kind === "sale"
              ? t("deleteConfirm")
              : pendingDelete.kind === "payment"
                ? tPayments("deleteConfirm")
                : tExpenses("deleteConfirm")
          }
          confirmLabel={tCommon("delete")}
          pending={
            pendingDelete.kind === "sale"
              ? deleteSale.isPending
              : pendingDelete.kind === "payment"
                ? deletePayment.isPending
                : deleteExpense.isPending
          }
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </div>
  );
}
