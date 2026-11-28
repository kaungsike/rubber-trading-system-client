"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  Eye,
  FileDown,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DateRangeFields } from "@/components/shared/date-range-fields";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { DocumentPaymentStatusBadge } from "@/components/shared/document-payment-status-badge";
import { HelpTip } from "@/components/shared/help-tip";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { SummaryCard } from "@/components/shared/summary-cards";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useBuyers, useRubberTypes } from "@/hooks/use-master-data";
import { useAuth } from "@/lib/auth-store";
import { apiErrorCode } from "@/lib/form-errors";
import { dateRangePreset, type DatePreset } from "@/lib/date";
import { formatKyats, formatLb } from "@/lib/format";

import { salesApi } from "../api";
import { useDeleteSale, useRestoreSale, useSales } from "../hooks";
import type { Sale, SaleStatus } from "../types";

type TrashedFilter = "active" | "with" | "only";
type PendingAction = { type: "delete" | "restore"; sale: Sale };

const PER_PAGE_OPTIONS = [10, 20, 50, 100];

export function SaleList() {
  const t = useTranslations("sales");
  const tCommon = useTranslations("common");
  const tHelp = useTranslations("help");
  const { role } = useAuth();
  const isOwner = role === "owner";

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [buyerId, setBuyerId] = useState("all");
  const [status, setStatus] = useState("all");
  const [createdBy, setCreatedBy] = useState("all");
  const [rubberTypeId, setRubberTypeId] = useState("all");
  const [trashed, setTrashed] = useState<TrashedFilter>("active");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isActionPending, setIsActionPending] = useState(false);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);

  const buyers = useBuyers({ is_active: true, per_page: 100 });
  const rubberTypes = useRubberTypes({ is_active: true, per_page: 100 });
  const users = useQuery({
    queryKey: ["sales", "users"],
    queryFn: () => salesApi.users(100).then((response) => response.data),
    enabled: isOwner,
  });
  const deleteSale = useDeleteSale();
  const restoreSale = useRestoreSale();

  const params = useMemo(
    () => ({
      q: debouncedSearch.trim() || undefined,
      from: from || undefined,
      to: to || undefined,
      buyer_id: buyerId === "all" ? undefined : Number(buyerId),
      status: (status === "all" ? undefined : status) as SaleStatus | undefined,
      created_by: createdBy !== "all" && isOwner ? Number(createdBy) : undefined,
      rubber_type_id:
        rubberTypeId === "all" ? undefined : Number(rubberTypeId),
      trashed: trashed === "active" ? undefined : trashed,
      sort: "sale_date",
      direction,
      page,
      per_page: perPage,
    }),
    [
      debouncedSearch,
      from,
      to,
      buyerId,
      status,
      createdBy,
      rubberTypeId,
      trashed,
      direction,
      page,
      perPage,
      isOwner,
    ],
  );

  const query = useSales(params);
  const rows = query.data?.items ?? [];

  const totals = rows.reduce(
    (sum, row) => ({
      revenue: sum.revenue + row.total_revenue,
      profit: sum.profit + row.gross_profit,
      netProfit: sum.netProfit + row.net_profit,
    }),
    { revenue: 0, profit: 0, netProfit: 0 },
  );

  function resetPage() {
    setPage(1);
  }

  function applyPreset(preset: DatePreset) {
    const range = dateRangePreset(preset);
    setFrom(range.from);
    setTo(range.to);
    resetPage();
  }

  function clearFilters() {
    setSearch("");
    setFrom("");
    setTo("");
    setBuyerId("all");
    setStatus("all");
    setCreatedBy("all");
    setRubberTypeId("all");
    setTrashed("active");
    setDirection("desc");
    setPerPage(20);
    resetPage();
  }

  const columns: DataTableColumn<Sale>[] = [
    {
      key: "voucher",
      header: t("voucherNo"),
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
      header: t("date"),
      cell: (row) => <span className="whitespace-nowrap">{row.sale_date}</span>,
    },
    {
      key: "buyer",
      header: t("buyer"),
      cell: (row) =>
        row.buyer ? (
          <Link
            className="whitespace-nowrap underline-offset-4 hover:underline"
            href={`/buyers/${row.buyer.id}`}
          >
            {row.buyer.name}
          </Link>
        ) : (
          "—"
        ),
    },
    {
      key: "weightOut",
      header: (
        <HelpTip
          label={t("weightOutShort")}
          helpText={tHelp("tooltip.weightOut")}
        />
      ),
      cell: (row) => formatLb(row.total_weight_out_lb),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "revenue",
      header: t("totalRevenue"),
      cell: (row) => formatKyats(row.total_revenue),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "grossProfit",
      header: (
        <HelpTip
          label={t("grossProfit")}
          helpText={tHelp("tooltip.grossProfit")}
        />
      ),
      cell: (row) => formatKyats(row.gross_profit),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "netProfit",
      header: (
        <HelpTip
          label={t("netProfit")}
          helpText={tHelp("tooltip.netProfit")}
        />
      ),
      cell: (row) => formatKyats(row.net_profit),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "paid",
      header: t("paid"),
      cell: (row) => formatKyats(row.paid_amount),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "balance",
      header: t("balance"),
      cell: (row) => formatKyats(row.balance),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "status",
      header: tCommon("status"),
      cell: (row) => (
        <DocumentPaymentStatusBadge
          status={row.status}
          isDeleted={Boolean(row.deleted_at)}
        />
      ),
    },
    {
      key: "createdBy",
      header: t("preparedBy"),
      cell: (row) => row.created_by_name ?? "—",
    },
    {
      key: "actions",
      header: tCommon("actions"),
      className: "text-right",
      cell: (row) => (
        <div className="flex justify-end gap-1">
          <Button type="button" variant="ghost" size="icon-sm" asChild>
            <Link
              href={`/sales/${row.id}`}
              aria-label={`${tCommon("view")} ${row.voucher_no}`}
              title={tCommon("view")}
            >
              <Eye aria-hidden="true" />
            </Link>
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" asChild>
            <Link
              href={`/sales/${row.id}/print`}
              aria-label={`${t("printVoucher")} ${row.voucher_no}`}
              title={t("printVoucher")}
            >
              <FileDown aria-hidden="true" />
            </Link>
          </Button>
          {!row.deleted_at ? (
            <Button type="button" variant="ghost" size="icon-sm" asChild>
              <Link
                href={`/sales/${row.id}/edit`}
                aria-label={`${tCommon("edit")} ${row.voucher_no}`}
                title={tCommon("edit")}
              >
                <Pencil aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
          {isOwner && row.deleted_at ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`${tCommon("restore")} ${row.voucher_no}`}
              title={tCommon("restore")}
              onClick={() => setPendingAction({ type: "restore", sale: row })}
            >
              <RotateCcw aria-hidden="true" />
            </Button>
          ) : null}
          {isOwner && !row.deleted_at ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`${tCommon("delete")} ${row.voucher_no}`}
              title={tCommon("delete")}
              onClick={() => setPendingAction({ type: "delete", sale: row })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  async function confirmAction() {
    if (!pendingAction) {
      return;
    }

    setBlockedReason(null);
    setIsActionPending(true);

    try {
      if (pendingAction.type === "delete") {
        await deleteSale.mutateAsync(pendingAction.sale.id);
        toast.success(t("deleted"));
      } else {
        await restoreSale.mutateAsync(pendingAction.sale.id);
        toast.success(t("restored"));
      }

      setPendingAction(null);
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
    } finally {
      setIsActionPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button type="button" asChild>
            <Link href="/sales/new">
              <Plus aria-hidden="true" />
              {t("new")}
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label={t("summaryRevenue")}>{formatKyats(totals.revenue)}</SummaryCard>
        <SummaryCard
          label={
            <HelpTip
              label={t("grossProfit")}
              helpText={tHelp("tooltip.grossProfit")}
            />
          }
        >
          {formatKyats(totals.profit)}
        </SummaryCard>
        <SummaryCard
          label={
            <HelpTip
              label={t("netProfit")}
              helpText={tHelp("tooltip.netProfit")}
            />
          }
        >
          {formatKyats(totals.netProfit)}
        </SummaryCard>
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">{t("summaryScope")}</p>

      {blockedReason ? (
        <p className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {blockedReason}
        </p>
      ) : null}

      <Card>
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="relative w-full sm:max-w-xs">
              <Search
                aria-hidden="true"
                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  resetPage();
                }}
                placeholder={t("searchPlaceholder")}
                aria-label={tCommon("search")}
                className="pl-9"
              />
            </div>

            <DateRangeFields
              from={from}
              to={to}
              onFromChange={(value) => {
                setFrom(value);
                resetPage();
              }}
              onToChange={(value) => {
                setTo(value);
                resetPage();
              }}
              onPreset={applyPreset}
              label={t("filterDate")}
            />

            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("buyer")}</p>
              <Select
                value={buyerId}
                onValueChange={(value) => {
                  setBuyerId(value);
                  resetPage();
                }}
              >
                <SelectTrigger aria-label={t("buyer")} className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tCommon("all")}</SelectItem>
                  {(buyers.data?.items ?? []).map((buyer) => (
                    <SelectItem key={buyer.id} value={String(buyer.id)}>
                      {buyer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{tCommon("status")}</p>
              <Select
                value={status}
                onValueChange={(value) => {
                  setStatus(value);
                  resetPage();
                }}
              >
                <SelectTrigger aria-label={tCommon("status")} className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tCommon("all")}</SelectItem>
                  {(["unpaid", "partial", "paid"] as const).map((item) => (
                    <SelectItem key={item} value={item}>
                      {t(`status${item[0].toUpperCase()}${item.slice(1)}` as "statusUnpaid" | "statusPartial" | "statusPaid")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isOwner ? (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t("preparedBy")}</p>
                <Select
                  value={createdBy}
                  onValueChange={(value) => {
                    setCreatedBy(value);
                    resetPage();
                  }}
                >
                  <SelectTrigger aria-label={t("preparedBy")} className="w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tCommon("all")}</SelectItem>
                    {(users.data?.items ?? []).map((user) => (
                      <SelectItem key={user.id} value={String(user.id)}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("rubberType")}</p>
              <Select
                value={rubberTypeId}
                onValueChange={(value) => {
                  setRubberTypeId(value);
                  resetPage();
                }}
              >
                <SelectTrigger aria-label={t("rubberType")} className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tCommon("all")}</SelectItem>
                  {(rubberTypes.data?.items ?? []).map((rubberType) => (
                    <SelectItem key={rubberType.id} value={String(rubberType.id)}>
                      {rubberType.name_en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{tCommon("deleted")}</p>
              <Select
                value={trashed}
                onValueChange={(value) => {
                  setTrashed(value as TrashedFilter);
                  resetPage();
                }}
              >
                <SelectTrigger aria-label={tCommon("deleted")} className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t("activeOnly")}</SelectItem>
                  <SelectItem value="with">{tCommon("all")}</SelectItem>
                  <SelectItem value="only">{tCommon("deleted")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button type="button" variant="ghost" onClick={clearFilters}>
              {tCommon("clearFilters")}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDirection((value) => (value === "desc" ? "asc" : "desc"))}
            >
              {direction === "desc" ? t("newestFirst") : t("oldestFirst")}
            </Button>
            <div className="flex items-center gap-2">
              <label className="text-xs text-muted-foreground" htmlFor="sale-per-page">
                {tCommon("rowsPerPage")}
              </label>
              <Select
                value={String(perPage)}
                onValueChange={(value) => {
                  setPerPage(Number(value));
                  resetPage();
                }}
              >
                <SelectTrigger id="sale-per-page" aria-label={tCommon("rowsPerPage")} className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PER_PAGE_OPTIONS.map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4">
          <div className="overflow-x-auto">
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(row) => row.id}
              isLoading={query.isPending}
            />
          </div>
          <Pagination meta={query.data?.meta} onPageChange={setPage} />
        </CardContent>
      </Card>

      {pendingAction ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setPendingAction(null);
            }
          }}
          destructive={pendingAction.type === "delete"}
          title={
            pendingAction.type === "delete" ? t("deleteConfirm") : t("restoreConfirm")
          }
          confirmLabel={
            pendingAction.type === "delete" ? tCommon("delete") : tCommon("restore")
          }
          pending={isActionPending}
          onConfirm={() => void confirmAction()}
        />
      ) : null}
    </div>
  );
}
