"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  Eye,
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
import { StatusBadge } from "@/components/shared/status-badge";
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
import { queryKeys } from "@/hooks/use-master-data";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useAuth } from "@/lib/auth-store";
import type { ListParams } from "@/lib/api-contracts";
import { buyerApi, sellerApi } from "@/lib/master-data-api";

import { PartyFormDialog } from "./party-form-dialog";
import { PartySummaryDialog } from "./party-summary-dialog";
import { partyCompanyName, type Party, type PartyKind } from "./shared";

type StatusFilter = "all" | "active" | "inactive";
type TrashedFilter = "active" | "with" | "only";
type PendingAction = { type: "delete" | "restore"; party: Party };

const PER_PAGE_OPTIONS = [10, 20, 50, 100];

export function PartyManager({ kind }: { kind: PartyKind }) {
  const t = useTranslations(kind);
  const tCommon = useTranslations("common");
  const tSellers = useTranslations("sellers");
  const tFilters = useTranslations("filters");
  const tStatus = useTranslations("status");
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const isOwner = role === "owner";

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [trashed, setTrashed] = useState<TrashedFilter>("active");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);

  const [formState, setFormState] = useState<{ party: Party | null } | null>(
    null,
  );
  const [summaryParty, setSummaryParty] = useState<Party | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isActionPending, setIsActionPending] = useState(false);

  function changeSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  function changeStatus(value: StatusFilter) {
    setStatus(value);
    setPage(1);
  }

  function changeTrashed(value: TrashedFilter) {
    setTrashed(value);
    setPage(1);
  }

  function changePerPage(value: number) {
    setPerPage(value);
    setPage(1);
  }

  const params = useMemo<ListParams>(
    () => ({
      q: debouncedSearch.trim() || undefined,
      is_active: status === "all" ? undefined : status === "active",
      trashed: trashed === "active" ? undefined : trashed,
      page,
      per_page: perPage,
    }),
    [debouncedSearch, status, trashed, page, perPage],
  );

  const api = kind === "sellers" ? sellerApi : buyerApi;
  const listQuery = useQuery({
    queryKey: queryKeys[kind](params),
    queryFn: () => api.list(params).then((response) => response.data),
    placeholderData: keepPreviousData,
  });

  const rows: Party[] = listQuery.data?.items ?? [];

  async function confirmAction() {
    if (!pendingAction) {
      return;
    }

    setIsActionPending(true);

    try {
      if (pendingAction.type === "delete") {
        await api.remove(pendingAction.party.id);
        toast.success(t("deleted"));
      } else {
        await api.restore(pendingAction.party.id);
        toast.success(t("restored"));
      }

      await queryClient.invalidateQueries({ queryKey: [kind] });
      setPendingAction(null);
    } catch {
      // The API interceptor already shows an error toast.
    } finally {
      setIsActionPending(false);
    }
  }

  const columns: DataTableColumn<Party>[] = [
    {
      key: "name",
      header:
        kind === "buyers"
          ? `${t("name")} / ${t("companyName")}`
          : t("name"),
      cell: (row) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.name}</span>
          {kind === "buyers" && partyCompanyName(row) ? (
            <span className="text-xs text-muted-foreground">
              {partyCompanyName(row)}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "phone",
      header: t("phone"),
      cell: (row) => row.phone ?? "—",
    },
    {
      key: "contact",
      header: `${t("address")} / ${t("note")}`,
      cell: (row) => (
        <div className="flex max-w-xs flex-col gap-0.5 text-sm">
          <span className="truncate" title={row.address ?? undefined}>
            {row.address ?? "—"}
          </span>
          {row.note ? (
            <span className="truncate text-muted-foreground" title={row.note}>
              {row.note}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: tCommon("status"),
      cell: (row) => (
        <StatusBadge
          isActive={row.is_active}
          isDeleted={Boolean(row.deleted_at)}
        />
      ),
    },
    {
      key: "actions",
      header: tCommon("actions"),
      className: "text-right",
      cell: (row) => (
        <div className="flex justify-end gap-1">
          {!row.deleted_at ? (
            <>
              {kind === "sellers" ? (
                <Button type="button" variant="ghost" size="icon-sm" asChild>
                  <Link
                    href={`/sellers/${row.id}`}
                    title={tSellers("viewDetails")}
                    aria-label={tSellers("viewDetails")}
                  >
                    <Eye aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                title={t("summary")}
                aria-label={t("summary")}
                onClick={() => setSummaryParty(row)}
              >
                <BarChart3 aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                title={tCommon("edit")}
                aria-label={tCommon("edit")}
                onClick={() => setFormState({ party: row })}
              >
                <Pencil aria-hidden="true" />
              </Button>
            </>
          ) : null}
          {isOwner && !row.deleted_at ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title={tCommon("delete")}
              aria-label={tCommon("delete")}
              onClick={() =>
                setPendingAction({ type: "delete", party: row })
              }
            >
              <Trash2 aria-hidden="true" />
            </Button>
          ) : null}
          {isOwner && row.deleted_at ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title={tCommon("restore")}
              aria-label={tCommon("restore")}
              onClick={() =>
                setPendingAction({ type: "restore", party: row })
              }
            >
              <RotateCcw aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button type="button" onClick={() => setFormState({ party: null })}>
            <Plus aria-hidden="true" />
            {t("new")}
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="relative w-full sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => changeSearch(event.target.value)}
              placeholder={tFilters("searchPlaceholder")}
              aria-label={tCommon("search")}
              className="pl-9"
            />
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{tFilters("status")}</p>
            <Select
              value={status}
              onValueChange={(value) => changeStatus(value as StatusFilter)}
            >
              <SelectTrigger className="w-36" aria-label={tFilters("status")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tCommon("all")}</SelectItem>
                <SelectItem value="active">{tStatus("active")}</SelectItem>
                <SelectItem value="inactive">{tStatus("inactive")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{tFilters("trashed")}</p>
            <Select
              value={trashed}
              onValueChange={(value) => changeTrashed(value as TrashedFilter)}
            >
              <SelectTrigger className="w-36" aria-label={tFilters("trashed")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">
                  {tFilters("onlyActive")}
                </SelectItem>
                <SelectItem value="with">{tFilters("withTrashed")}</SelectItem>
                <SelectItem value="only">{tFilters("onlyDeleted")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{tFilters("perPage")}</p>
            <Select
              value={String(perPage)}
              onValueChange={(value) => changePerPage(Number(value))}
            >
              <SelectTrigger className="w-24" aria-label={tFilters("perPage")}>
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
        </CardContent>
      </Card>

      <div className="space-y-4">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          isLoading={listQuery.isLoading}
          emptyText={tCommon("noData")}
        />
        <Pagination
          meta={listQuery.data?.meta}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>

      {formState ? (
        <PartyFormDialog
          key={formState.party?.id ?? "new"}
          kind={kind}
          party={formState.party}
          onClose={() => setFormState(null)}
        />
      ) : null}

      {summaryParty ? (
        <PartySummaryDialog
          key={summaryParty.id}
          kind={kind}
          party={summaryParty}
          onClose={() => setSummaryParty(null)}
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
          pendingAction?.type === "restore"
            ? tCommon("restore")
            : tCommon("delete")
        }
        description={
          pendingAction?.type === "restore"
            ? t("restoreConfirm")
            : t("deleteConfirm")
        }
        confirmLabel={
          pendingAction?.type === "restore"
            ? tCommon("restore")
            : tCommon("delete")
        }
        destructive={pendingAction?.type === "delete"}
        pending={isActionPending}
        onConfirm={() => void confirmAction()}
      />
    </div>
  );
}
