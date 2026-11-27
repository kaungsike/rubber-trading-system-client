"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-store";
import { formatKyats, formatLb } from "@/lib/format";

import {
  useDeletePayment,
  useDeleteExpense,
  useDeletePurchase,
  usePurchase,
  useRestorePurchase,
} from "../hooks";
import type {
  PurchaseExpense,
  PurchaseItem,
  PurchasePayment,
} from "../types";

import { ExpenseDialog } from "./expense-dialog";
import { PaymentDialog } from "./payment-dialog";
import { PurchaseStatusBadge } from "./purchase-status-badge";

type PurchaseDetailProps = { id: number | string };

type PendingAction =
  | { type: "delete"; id: number | string; voucher: string }
  | { type: "restore"; id: number | string; voucher: string }
  | { type: "delete-payment"; payment: PurchasePayment }
  | { type: "delete-expense"; expense: PurchaseExpense };

export function PurchaseDetail({ id }: PurchaseDetailProps) {
  const t = useTranslations("purchases");
  const tCommon = useTranslations("common");
  const tPayments = useTranslations("payments");
  const tExpenses = useTranslations("expenses");
  const router = useRouter();
  const { role } = useAuth();
  const isOwner = role === "owner";

  const query = usePurchase(id);
  const deletePurchase = useDeletePurchase();
  const restorePurchase = useRestorePurchase();
  const deletePayment = useDeletePayment(id);
  const deleteExpense = useDeleteExpense(id);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isActionPending, setIsActionPending] = useState(false);

  if (query.isPending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t("loadingDetail")}
      </p>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("notFound")} />
        <Button type="button" variant="outline" asChild>
          <Link href="/purchases">
            <ArrowLeft aria-hidden="true" />
            {t("backToList")}
          </Link>
        </Button>
      </div>
    );
  }

  const purchase = query.data;
  const items = purchase.items ?? [];
  const payments = purchase.payments ?? [];
  const expenses = purchase.expenses ?? [];
  const hasPayments = payments.length > 0;
  const hasUsedStock = items.some(
    (item) => Number(item.remaining_lb) < Number(item.weight_in_lb),
  );

  const itemColumns: DataTableColumn<PurchaseItem>[] = [
    {
      key: "rubberType",
      header: t("rubberType"),
      cell: (row) => (
        <div className="flex flex-col">
          <span className="font-medium">
            {row.rubber_type?.name_en ?? `#${row.rubber_type_id}`}
          </span>
          <span className="text-xs text-muted-foreground">
            {row.rubber_type?.code ?? "—"}
          </span>
        </div>
      ),
    },
    {
      key: "weight",
      header: t("weightInLb"),
      cell: (row) => formatLb(row.weight_in_lb),
      className: "text-right",
    },
    {
      key: "price",
      header: t("pricePerLb"),
      cell: (row) => formatKyats(row.price_per_lb),
      className: "text-right",
    },
    {
      key: "remaining",
      header: t("remainingStock"),
      cell: (row) => formatLb(row.remaining_lb),
      className: "text-right",
    },
    {
      key: "amount",
      header: t("amount"),
      cell: (row) => (
        <span className="font-medium tabular-nums">
          {formatKyats(row.line_total)}
        </span>
      ),
      className: "text-right",
    },
  ];

  const paymentColumns: DataTableColumn<PurchasePayment>[] = [
    {
      key: "date",
      header: tPayments("date"),
      cell: (row) => row.payment_date,
    },
    {
      key: "method",
      header: tPayments("method"),
      cell: (row) => row.method_label ?? row.method,
    },
    {
      key: "reference",
      header: tPayments("reference"),
      cell: (row) => row.reference ?? "—",
    },
    {
      key: "recordedBy",
      header: tPayments("recordedBy"),
      cell: (row) => row.created_by_name ?? "—",
    },
    {
      key: "amount",
      header: tPayments("amount"),
      cell: (row) => formatKyats(row.amount),
      className: "text-right",
    },
    ...(isOwner && !purchase.deleted_at
      ? [
          {
            key: "actions",
            header: tCommon("actions"),
            className: "text-right",
            cell: (row: PurchasePayment) => (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${tCommon("delete")} ${formatKyats(row.amount)}`}
                title={tCommon("delete")}
                onClick={() =>
                  setPendingAction({ type: "delete-payment", payment: row })
                }
              >
                <Trash2 aria-hidden="true" />
              </Button>
            ),
          },
        ]
      : []),
  ];

  const expenseColumns: DataTableColumn<PurchaseExpense>[] = [
    {
      key: "date",
      header: tExpenses("date"),
      cell: (row) => row.expense_date,
    },
    {
      key: "category",
      header: tExpenses("category"),
      cell: (row) => row.category_label ?? row.category,
    },
    {
      key: "note",
      header: tExpenses("note"),
      cell: (row) => row.note ?? "—",
    },
    {
      key: "amount",
      header: tExpenses("amount"),
      cell: (row) => formatKyats(row.amount),
      className: "text-right",
    },
    ...(isOwner && !purchase.deleted_at
      ? [
          {
            key: "actions",
            header: tCommon("actions"),
            className: "text-right",
            cell: (row: PurchaseExpense) => (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`${tCommon("delete")} ${formatKyats(row.amount)}`}
                title={tCommon("delete")}
                onClick={() =>
                  setPendingAction({ type: "delete-expense", expense: row })
                }
              >
                <Trash2 aria-hidden="true" />
              </Button>
            ),
          },
        ]
      : []),
  ];

  async function confirmAction() {
    if (!pendingAction) {
      return;
    }

    setIsActionPending(true);

    try {
      if (pendingAction.type === "delete") {
        await deletePurchase.mutateAsync(pendingAction.id);
        toast.success(t("deleted"));
        router.push("/purchases");
      } else if (pendingAction.type === "restore") {
        await restorePurchase.mutateAsync(pendingAction.id);
        toast.success(t("restored"));
      } else if (pendingAction.type === "delete-payment") {
        await deletePayment.mutateAsync(pendingAction.payment.id);
        toast.success(tPayments("deleted"));
      } else {
        await deleteExpense.mutateAsync(pendingAction.expense.id);
        toast.success(tExpenses("deleted"));
      }

      setPendingAction(null);
    } catch {
      // The API interceptor already shows an error toast.
    } finally {
      setIsActionPending(false);
    }
  }

  const pendingDescription = (() => {
    if (!pendingAction) {
      return undefined;
    }

    if (pendingAction.type === "delete") {
      return t("deleteConfirm", { voucher: pendingAction.voucher });
    }

    if (pendingAction.type === "restore") {
      return t("restoreConfirm", { voucher: pendingAction.voucher });
    }

    if (pendingAction.type === "delete-payment") {
      return tPayments("deleteConfirm", {
        amount: formatKyats(pendingAction.payment.amount),
      });
    }

    return tExpenses("deleteConfirm", {
      amount: formatKyats(pendingAction.expense.amount),
    });
  })();

  return (
    <div className="space-y-6">
      <PageHeader
        title={purchase.voucher_no}
        description={`${t("date")}: ${purchase.purchase_date}`}
        actions={
          <>
            <Button type="button" variant="outline" asChild>
              <Link href="/purchases">
                <ArrowLeft aria-hidden="true" />
                {t("backToList")}
              </Link>
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href={`/purchases/${purchase.id}/print`}>
                <Printer aria-hidden="true" />
                {t("printVoucher")}
              </Link>
            </Button>
            <Button type="button" variant="outline" asChild>
              <Link href={`/purchases/${purchase.id}/print?pdf=1`}>
                <FileDown aria-hidden="true" />
                {t("downloadPdf")}
              </Link>
            </Button>
            {!purchase.deleted_at ? (
              <Button type="button" variant="outline" asChild>
                <Link href={`/purchases/${purchase.id}/edit`}>
                  <Pencil aria-hidden="true" />
                  {tCommon("edit")}
                </Link>
              </Button>
            ) : null}
            {isOwner && purchase.deleted_at ? (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setPendingAction({
                    type: "restore",
                    id: purchase.id,
                    voucher: purchase.voucher_no,
                  })
                }
              >
                <RotateCcw aria-hidden="true" />
                {tCommon("restore")}
              </Button>
            ) : null}
            {isOwner && !purchase.deleted_at ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() =>
                  setPendingAction({
                    type: "delete",
                    id: purchase.id,
                    voucher: purchase.voucher_no,
                  })
                }
              >
                <Trash2 aria-hidden="true" />
                {tCommon("delete")}
              </Button>
            ) : null}
          </>
        }
      />

      {purchase.deleted_at ? (
        <Badge variant="secondary">{tCommon("deleted")}</Badge>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard label={t("seller")}>
          {purchase.seller ? (
            <Link
              className="font-medium underline-offset-4 hover:underline"
              href={`/sellers/${purchase.seller.id}`}
            >
              {purchase.seller.name}
            </Link>
          ) : (
            "—"
          )}
        </SummaryCard>
        <SummaryCard label={t("totalWeight")}>
          {formatLb(purchase.total_weight_lb)}
        </SummaryCard>
        <SummaryCard label={t("total")}>
          {formatKyats(purchase.total_amount)}
        </SummaryCard>
        <SummaryCard label={t("paid")}>
          {formatKyats(purchase.paid_amount)}
        </SummaryCard>
        <SummaryCard label={t("balance")}>
          {formatKyats(purchase.balance)}
          <span className="ml-2">
            <PurchaseStatusBadge status={purchase.status} />
          </span>
        </SummaryCard>
      </div>

      {hasPayments || hasUsedStock ? (
        <div
          role="status"
          className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <p className="font-medium">{t("reasonTitle")}</p>
          <ul className="mt-1 list-disc pl-5">
            {hasPayments ? <li>{t("reasonPayments")}</li> : null}
            {hasUsedStock ? <li>{t("reasonStock")}</li> : null}
          </ul>
          <p className="mt-1">{t("editNoteOnly")}</p>
        </div>
      ) : null}

      {purchase.note ? (
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t("note")}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{purchase.note}</p>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("items")}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            columns={itemColumns}
            rows={items}
            rowKey={(row) => row.id}
            emptyText={tCommon("noData")}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-base">{t("paymentHistory")}</CardTitle>
          {!purchase.deleted_at && purchase.balance > 0 ? (
            <Button type="button" size="sm" onClick={() => setPaymentOpen(true)}>
              <Plus aria-hidden="true" />
              {t("addPayment")}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {payments.length === 0 && !hasPayments ? (
            <p className="text-sm text-muted-foreground">{tPayments("noPayments")}</p>
          ) : (
            <DataTable
              columns={paymentColumns}
              rows={payments}
              rowKey={(row) => row.id}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-base">{t("costHistory")}</CardTitle>
          {!purchase.deleted_at ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setExpenseOpen(true)}
            >
              <Plus aria-hidden="true" />
              {t("addCost")}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {expenses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{tExpenses("noCosts")}</p>
          ) : (
            <DataTable
              columns={expenseColumns}
              rows={expenses}
              rowKey={(row) => row.id}
            />
          )}
        </CardContent>
      </Card>

      {paymentOpen ? (
        <PaymentDialog
          purchaseId={purchase.id}
          balance={purchase.balance}
          onClose={() => setPaymentOpen(false)}
        />
      ) : null}

      {expenseOpen ? (
        <ExpenseDialog
          purchaseId={purchase.id}
          onClose={() => setExpenseOpen(false)}
        />
      ) : null}

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingAction(null);
          }
        }}
        title={
          pendingAction?.type === "delete-payment"
            ? tPayments("title")
            : pendingAction?.type === "delete-expense"
              ? tExpenses("title")
              : pendingAction?.type === "restore"
                ? tCommon("restore")
                : tCommon("delete")
        }
        description={pendingDescription}
        destructive
        pending={isActionPending}
        onConfirm={confirmAction}
      />
    </div>
  );
}

function SummaryCard({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="mt-1 text-sm font-medium">{children}</div>
      </CardContent>
    </Card>
  );
}
