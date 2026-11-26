"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Power, PowerOff, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { RubberTypeFormDialog } from "@/components/rubber-types/rubber-type-form-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useRubberTypes } from "@/hooks/use-master-data";
import { isLocale } from "@/i18n/config";
import type { ListParams, RubberType } from "@/lib/api-contracts";
import { useRole } from "@/lib/auth-store";
import { localizedName } from "@/lib/locale-name";
import { rubberTypesApi } from "@/lib/master-data-api";

const RUBBER_TYPES_ROOT_KEY = ["rubber-types"] as const;
const DEFAULT_PER_PAGE = 10;

type StatusFilter = "all" | "active" | "inactive";
type TrashedFilter = "active" | "with" | "only";
type PendingAction = "status" | "delete" | "restore";
type ConfirmState = {
  action: "delete" | "restore";
  item: RubberType;
};

export function RubberTypesScreen() {
  const t = useTranslations("rubberTypes");
  const tCommon = useTranslations("common");
  const tFilters = useTranslations("filters");
  const tStatus = useTranslations("status");
  const localeValue = useLocale();
  const locale = isLocale(localeValue) ? localeValue : "en";
  const role = useRole();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [trashedFilter, setTrashedFilter] = useState<TrashedFilter>("active");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RubberType | null>(null);
  const [pending, setPending] = useState<{
    id: RubberType["id"];
    action: PendingAction;
  } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const params = useMemo<ListParams>(
    () => ({
      q: debouncedSearch.trim() || undefined,
      is_active:
        statusFilter === "active"
          ? true
          : statusFilter === "inactive"
            ? false
            : undefined,
      trashed:
        trashedFilter === "with"
          ? "with"
          : trashedFilter === "only"
            ? "only"
            : undefined,
      page,
      per_page: perPage,
    }),
    [debouncedSearch, statusFilter, trashedFilter, page, perPage],
  );

  const rubberTypesQuery = useRubberTypes(params);
  const rows = rubberTypesQuery.data?.items ?? [];

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: RUBBER_TYPES_ROOT_KEY });
  }

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(item: RubberType) {
    setEditing(item);
    setFormOpen(true);
  }

  async function toggleStatus(item: RubberType) {
    setPending({ id: item.id, action: "status" });

    try {
      if (item.is_active) {
        await rubberTypesApi.deactivate(item.id);
      } else {
        await rubberTypesApi.activate(item.id);
      }

      await refresh();
      toast.success(t("statusChanged"));
    } catch {
      // The API interceptor already shows the error toast.
    } finally {
      setPending(null);
    }
  }

  async function handleConfirm() {
    if (!confirm) {
      return;
    }

    const { action, item } = confirm;
    setPending({ id: item.id, action });

    try {
      if (action === "delete") {
        await rubberTypesApi.remove(item.id);
        toast.success(t("deleted"));
      } else {
        await rubberTypesApi.restore(item.id);
        toast.success(t("restored"));
      }

      await refresh();
      setConfirm(null);
    } catch {
      // Keep the confirmation open so the user can retry.
    } finally {
      setPending(null);
    }
  }

  const columns: DataTableColumn<RubberType>[] = [
    {
      key: "code",
      header: t("code"),
      cell: (row) => (
        <span className="font-mono text-xs">{row.code}</span>
      ),
    },
    {
      key: "name",
      header: t("nameEn"),
      cell: (row) => (
        <div className="flex flex-col">
          <span className="font-medium">
            {localizedName(locale, row.name_en, row.name_my)}
          </span>
          <span className="text-xs text-muted-foreground">{row.name_en}</span>
        </div>
      ),
    },
    {
      key: "sort_order",
      header: t("sortOrder"),
      cell: (row) => <span className="tabular-nums">{row.sort_order}</span>,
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
      cell: (row) => {
        const isPending = pending?.id === row.id;

        return (
          <div className="flex justify-end gap-1">
            {row.deleted_at ? (
              role === "owner" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={tCommon("restore")}
                  disabled={isPending}
                  onClick={() => setConfirm({ action: "restore", item: row })}
                >
                  <RotateCcw aria-hidden="true" />
                </Button>
              ) : null
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={tCommon("edit")}
                  disabled={isPending}
                  onClick={() => openEdit(row)}
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={row.is_active ? t("deactivate") : t("activate")}
                  disabled={isPending}
                  onClick={() => toggleStatus(row)}
                >
                  {row.is_active ? (
                    <PowerOff aria-hidden="true" />
                  ) : (
                    <Power aria-hidden="true" />
                  )}
                </Button>
                {role === "owner" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={tCommon("delete")}
                    disabled={isPending}
                    onClick={() => setConfirm({ action: "delete", item: row })}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                ) : null}
              </>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button type="button" onClick={openCreate}>
            <Plus aria-hidden="true" />
            {t("new")}
          </Button>
        }
      />

      <Card>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-2 lg:col-span-2">
            <Label htmlFor="rubber-type-search">{tFilters("searchPlaceholder")}</Label>
            <Input
              id="rubber-type-search"
              value={search}
              placeholder={tFilters("searchPlaceholder")}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="space-y-2">
            <Label>{tFilters("status")}</Label>
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as StatusFilter);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tCommon("all")}</SelectItem>
                <SelectItem value="active">{tStatus("active")}</SelectItem>
                <SelectItem value="inactive">{tStatus("inactive")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{tFilters("trashed")}</Label>
            <Select
              value={trashedFilter}
              onValueChange={(value) => {
                setTrashedFilter(value as TrashedFilter);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full">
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
          <div className="space-y-2">
            <Label>{tFilters("perPage")}</Label>
            <Select
              value={String(perPage)}
              onValueChange={(value) => {
                setPerPage(Number(value));
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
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
          isLoading={rubberTypesQuery.isPending}
          emptyText={tCommon("noData")}
        />
        <Pagination
          meta={rubberTypesQuery.data?.meta}
          onPageChange={setPage}
        />
      </div>

      <RubberTypeFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        rubberType={editing}
        onSuccess={refresh}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(open) => {
          if (!open) {
            setConfirm(null);
          }
        }}
        title={
          confirm?.action === "restore" ? tCommon("restore") : tCommon("delete")
        }
        description={
          confirm?.action === "restore"
            ? t("restoreConfirm")
            : t("deleteConfirm")
        }
        confirmLabel={
          confirm?.action === "restore" ? tCommon("restore") : tCommon("delete")
        }
        destructive={confirm?.action === "delete"}
        pending={Boolean(
          confirm && pending && pending.action === confirm.action,
        )}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
