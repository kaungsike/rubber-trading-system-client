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
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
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
import { useRubberTypes, useSellers } from "@/hooks/use-master-data";
import { useAuth } from "@/lib/auth-store";
import { dateRangePreset, type DatePreset } from "@/lib/date";
import { formatKyats, formatLb } from "@/lib/format";

import { purchasesApi } from "../api";
import {
  useDeletePurchase,
  usePurchases,
  useRestorePurchase,
} from "../hooks";
import type { Purchase, PurchaseStatus } from "../types";

import { PurchaseStatusBadge } from "./purchase-status-badge";

type TrashedFilter = "active" | "with" | "only";
type PendingAction = {
  type: "delete" | "restore";
  purchase: Purchase;
};

const PER_PAGE_OPTIONS = [10, 20, 50, 100];

export function PurchaseList() {
  const t = useTranslations("purchases");
  const tCommon = useTranslations("common");
  const { role } = useAuth();
  const isOwner = role === "owner";

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sellerId, setSellerId] = useState("all");
  const [status, setStatus] = useState("all");
  const [createdBy, setCreatedBy] = useState("all");
  const [rubberTypeId, setRubberTypeId] = useState("all");
  const [trashed, setTrashed] = useState<TrashedFilter>("active");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isActionPending, setIsActionPending] = useState(false);

  const sellers = useSellers({ is_active: true, per_page: 100 });
  const rubberTypes = useRubberTypes({ is_active: true, per_page: 100 });
  const users = useQuery({
    queryKey: ["purchases", "users"],
    queryFn: () => purchasesApi.users(100).then((response) => response.data),
    enabled: isOwner,
  });
  const deletePurchase = useDeletePurchase();
  const restorePurchase = useRestorePurchase();

  const params = useMemo(
    () => ({
      q: debouncedSearch.trim() || undefined,
      from: from || undefined,
      to: to || undefined,
      seller_id: sellerId === "all" ? undefined : Number(sellerId),
      status: (status === "all" ? undefined : status) as
        | PurchaseStatus
        | undefined,
      created_by:
        createdBy !== "all" && isOwner ? Number(createdBy) : undefined,
      rubber_type_id:
        rubberTypeId === "all" ? undefined : Number(rubberTypeId),
      trashed: trashed === "active" ? undefined : trashed,
      sort: "purchase_date",
      direction,
      page,
      per_page: perPage,
    }),
    [
      debouncedSearch,
      from,
      to,
      sellerId,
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

  const query = usePurchases(params);
  const rows = query.data?.items ?? [];

  const totals = rows.reduce(
    (sum, row) => ({
      bought: sum.bought + row.total_amount,
      paid: sum.paid + row.paid_amount,
      balance: sum.balance + row.balance,
    }),
    { bought: 0, paid: 0, balance: 0 },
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
    setSellerId("all");
    setStatus("all");
    setCreatedBy("all");
    setRubberTypeId("all");
    setTrashed("active");
    setDirection("desc");
    setPerPage(20);
    resetPage();
  }

  const columns: DataTableColumn<Purchase>[] = [
    {
      key: "voucher",
      header: t("voucherNo"),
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
      header: t("date"),
      cell: (row) => <span className="whitespace-nowrap">{row.purchase_date}</span>,
    },
    {
      key: "seller",
      header: t("seller"),
      cell: (row) =>
        row.seller ? (
          <Link
            className="whitespace-nowrap underline-offset-4 hover:underline"
            href={`/sellers/${row.seller.id}`}
          >
            {row.seller.name}
          </Link>
        ) : (
          "—"
        ),
    },
    {
      key: "weight",
      header: t("totalWeight"),
      cell: (row) => formatLb(row.total_weight_lb),
      className: "text-right whitespace-nowrap",
    },
    {
      key: "total",
      header: t("total"),
      cell: (row) => formatKyats(row.total_amount),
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
      header: t("status"),
      cell: (row) => <PurchaseStatusBadge status={row.status} />,
    },
    {
      key: "createdBy",
      header: t("createdBy"),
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
              href={`/purchases/${row.id}`}
              aria-label={`${tCommon("view")} ${row.voucher_no}`}
              title={tCommon("view")}
            >
              <Eye aria-hidden="true" />
            </Link>
          </Button>
          <Button type="button" variant="ghost" size="icon-sm" asChild>
            <Link
              href={`/purchases/${row.id}/print`}
              aria-label={`${t("printVoucher")} ${row.voucher_no}`}
              title={t("printVoucher")}
            >
              <FileDown aria-hidden="true" />
            </Link>
          </Button>
          {!row.deleted_at ? (
            <Button type="button" variant="ghost" size="icon-sm" asChild>
              <Link
                href={`/purchases/${row.id}/edit`}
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
              onClick={() => setPendingAction({ type: "restore", purchase: row })}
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
              onClick={() => setPendingAction({ type: "delete", purchase: row })}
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

    setIsActionPending(true);

    try {
      if (pendingAction.type === "delete") {
        await deletePurchase.mutateAsync(pendingAction.purchase.id);
        toast.success(t("deleted"));
      } else {
        await restorePurchase.mutateAsync(pendingAction.purchase.id);
        toast.success(t("restored"));
      }

      setPendingAction(null);
    } catch {
      // The API interceptor already shows an error toast.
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
            <Link href="/purchases/new">
              <Plus aria-hidden="true" />
              {t("new")}
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">
              {t("summaryTotalBought")}
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {formatKyats(totals.bought)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t("summaryTotalPaid")}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {formatKyats(totals.paid)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">
              {t("summaryTotalUnpaid")}
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {formatKyats(totals.balance)}
            </p>
          </CardContent>
        </Card>
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">{t("summaryScope")}</p>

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

            <FilterField label={t("filterDate")}>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={from}
                  onChange={(event) => {
                    setFrom(event.target.value);
                    resetPage();
                  }}
                  aria-label={tCommon("from")}
                  className="w-40"
                />
                <span className="text-xs text-muted-foreground">
                  {tCommon("to")}
                </span>
                <Input
                  type="date"
                  value={to}
                  onChange={(event) => {
                    setTo(event.target.value);
                    resetPage();
                  }}
                  aria-label={tCommon("to")}
                  className="w-40"
                />
              </div>
            </FilterField>

            <FilterField label={t("filterDate")}>
              <div className="flex flex-wrap gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset("today")}
                >
                  {tCommon("today")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset("week")}
                >
                  {tCommon("thisWeek")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => applyPreset("month")}
                >
                  {tCommon("thisMonth")}
                </Button>
              </div>
            </FilterField>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <FilterField label={t("filterSeller")}>
              <Select
                value={sellerId}
                onValueChange={(value) => {
                  setSellerId(value);
                  resetPage();
                }}
              >
                <SelectTrigger aria-label={t("filterSeller")} className="w-full">
                  <SelectValue placeholder={t("allSellers")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("allSellers")}</SelectItem>
                  {(sellers.data?.items ?? []).map((seller) => (
                    <SelectItem key={seller.id} value={String(seller.id)}>
                      {seller.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FilterField>

            <FilterField label={t("filterStatus")}>
              <Select
                value={status}
                onValueChange={(value) => {
                  setStatus(value);
                  resetPage();
                }}
              >
                <SelectTrigger aria-label={t("filterStatus")} className="w-full">
                  <SelectValue placeholder={tCommon("all")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tCommon("all")}</SelectItem>
                  <SelectItem value="unpaid">{t("statusUnpaid")}</SelectItem>
                  <SelectItem value="partial">{t("statusPartial")}</SelectItem>
                  <SelectItem value="paid">{t("statusPaid")}</SelectItem>
                </SelectContent>
              </Select>
            </FilterField>

            <FilterField label={t("filterRubberType")}>
              <Select
                value={rubberTypeId}
                onValueChange={(value) => {
                  setRubberTypeId(value);
                  resetPage();
                }}
              >
                <SelectTrigger
                  aria-label={t("filterRubberType")}
                  className="w-full"
                >
                  <SelectValue placeholder={t("allTypes")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("allTypes")}</SelectItem>
                  {(rubberTypes.data?.items ?? []).map((type) => (
                    <SelectItem key={type.id} value={String(type.id)}>
                      {type.code} — {type.name_en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FilterField>

            {isOwner ? (
              <FilterField label={t("filterCreatedBy")}>
                <Select
                  value={createdBy}
                  onValueChange={(value) => {
                    setCreatedBy(value);
                    resetPage();
                  }}
                >
                  <SelectTrigger
                    aria-label={t("filterCreatedBy")}
                    className="w-full"
                  >
                    <SelectValue placeholder={t("allUsers")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("allUsers")}</SelectItem>
                    {(users.data?.items ?? []).map((user) => (
                      <SelectItem key={user.id} value={String(user.id)}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FilterField>
            ) : null}

            <FilterField label={t("filterTrashed")}>
              <Select
                value={trashed}
                onValueChange={(value) => {
                  setTrashed(value as TrashedFilter);
                  resetPage();
                }}
              >
                <SelectTrigger aria-label={t("filterTrashed")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{t("trashedActive")}</SelectItem>
                  <SelectItem value="with">{t("trashedWith")}</SelectItem>
                  <SelectItem value="only">{t("trashedOnly")}</SelectItem>
                </SelectContent>
              </Select>
            </FilterField>

            <FilterField label={t("sortNewest")}>
              <Select
                value={direction}
                onValueChange={(value) => {
                  setDirection(value as "asc" | "desc");
                  resetPage();
                }}
              >
                <SelectTrigger aria-label={t("sortNewest")} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="desc">{t("sortNewest")}</SelectItem>
                  <SelectItem value="asc">{t("sortOldest")}</SelectItem>
                </SelectContent>
              </Select>
            </FilterField>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {tCommon("resultCount", { count: query.data?.meta.total ?? 0 })}
            </p>
            <div className="flex items-center gap-3">
              <FilterField label={tCommon("rowsPerPage")}>
                <Select
                  value={String(perPage)}
                  onValueChange={(value) => {
                    setPerPage(Number(value));
                    resetPage();
                  }}
                >
                  <SelectTrigger
                    aria-label={tCommon("rowsPerPage")}
                    className="w-20"
                  >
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
              </FilterField>
              <Button type="button" variant="ghost" onClick={clearFilters}>
                {tCommon("clearFilters")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="overflow-x-auto">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={query.isPending}
          emptyText={tCommon("noData")}
        />
      </div>

      <Pagination meta={query.data?.meta} onPageChange={setPage} />

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingAction(null);
          }
        }}
        title={
          pendingAction?.type === "restore"
            ? tCommon("restore")
            : tCommon("delete")
        }
        description={
          pendingAction
            ? pendingAction.type === "restore"
              ? t("restoreConfirm", { voucher: pendingAction.purchase.voucher_no })
              : t("deleteConfirm", { voucher: pendingAction.purchase.voucher_no })
            : undefined
        }
        destructive
        pending={isActionPending}
        onConfirm={confirmAction}
      />
    </div>
  );
}

function FilterField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}
