"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/shared/data-table";
import { FilterField } from "@/components/shared/filter-field";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useAuth } from "@/lib/auth-store";
import { dateRangePreset, type DatePreset } from "@/lib/date";
import { formatDate, formatKyats } from "@/lib/format";

import {
  useCreateExpense,
  useDeleteExpense,
  useExpenses,
  useExpenseUsers,
  useRestoreExpense,
  useUpdateExpense,
} from "../hooks";
import type {
  Expense,
  ExpenseCategory,
  ExpenseInput,
  ExpenseLinkFilter,
  TrashedFilter,
} from "../types";
import { ExpenseFormDialog } from "./expense-form-dialog";

type DialogState =
  | { mode: "create" }
  | { mode: "edit"; expense: Expense }
  | null;

type PendingAction = {
  type: "delete" | "restore";
  expense: Expense;
};

const CATEGORIES: ExpenseCategory[] = ["transport", "labor", "loading", "other"];

type SortField =
  | "expense_date"
  | "category"
  | "amount"
  | "created_at"
  | "updated_at";

export function ExpenseList({ initialCreate = false }: { initialCreate?: boolean }) {
  const t = useTranslations("expenses");
  const tCommon = useTranslations("common");

  const { role } = useAuth();
  const isOwner = role === "owner";

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [category, setCategory] = useState<"all" | ExpenseCategory>("all");
  const [link, setLink] = useState<ExpenseLinkFilter>("all");
  const [createdBy, setCreatedBy] = useState("all");
  const [trashed, setTrashed] = useState<TrashedFilter>("active");
  const [sort, setSort] = useState<SortField>(
    "expense_date",
  );
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [dialog, setDialog] = useState<DialogState>(
    initialCreate ? { mode: "create" } : null,
  );
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isActionPending, setIsActionPending] = useState(false);

  const users = useExpenseUsers(isOwner);
  const expenses = useExpenses(
    useMemo(
      () => ({
        q: debouncedSearch.trim() || undefined,
        from: from || undefined,
        to: to || undefined,
        category: category === "all" ? undefined : category,
        link,
        created_by: createdBy === "all" ? undefined : createdBy,
        trashed,
        sort,
        direction,
        page,
        per_page: perPage,
      }),
      [
        category,
        createdBy,
        debouncedSearch,
        direction,
        from,
        link,
        page,
        perPage,
        sort,
        to,
        trashed,
      ],
    ),
  );

  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense(
    dialog?.mode === "edit" ? dialog.expense.id : 0,
  );
  const deleteExpense = useDeleteExpense();
  const restoreExpense = useRestoreExpense();

  const rows = useMemo(() => expenses.data?.items ?? [], [expenses.data]);

  const usersById = useMemo(() => {
    const map = new Map<string, string>();

    (users.data?.items ?? []).forEach((user) => {
      map.set(String(user.id), user.name);
    });

    return map;
  }, [users.data]);

  const pageTotal = useMemo(
    () => rows.reduce((sum, row) => sum + row.amount, 0),
    [rows],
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
    setCategory("all");
    setLink("all");
    setCreatedBy("all");
    setTrashed("active");
    setSort("expense_date");
    setDirection("desc");
    setPerPage(20);
    resetPage();
  }

  async function handleSubmit(input: ExpenseInput) {
    if (dialog?.mode === "edit") {
      await updateExpense.mutateAsync(input);
      toast.success(t("updated"));
    } else {
      await createExpense.mutateAsync(input);
      toast.success(t("created"));
    }
  }

  async function handleConfirmAction() {
    if (!pendingAction) {
      return;
    }

    setIsActionPending(true);

    try {
      if (pendingAction.type === "delete") {
        await deleteExpense.mutateAsync(pendingAction.expense.id);
        toast.success(t("deleted"));
      } else {
        await restoreExpense.mutateAsync(pendingAction.expense.id);
        toast.success(t("restored"));
      }

      setPendingAction(null);
    } catch {
      // The API interceptor already shows an error toast.
    } finally {
      setIsActionPending(false);
    }
  }

  function creatorLabel(id: number | string | null): string {
    if (id === null || id === undefined) {
      return "—";
    }

    return usersById.get(String(id)) ?? `#${id}`;
  }

  const columns: DataTableColumn<Expense>[] = [
    {
      key: "date",
      header: t("date"),
      cell: (row) => (
        <span className="whitespace-nowrap">{formatDate(row.expense_date)}</span>
      ),
    },
    {
      key: "category",
      header: t("category"),
      cell: (row) => (
        <Badge variant="secondary">{t(`categories.${row.category}`)}</Badge>
      ),
    },
    {
      key: "amount",
      header: t("amount"),
      className: "text-right",
      cell: (row) => (
        <span className="whitespace-nowrap font-medium tabular-nums">
          {formatKyats(row.amount)}
        </span>
      ),
    },
    {
      key: "note",
      header: t("note"),
      cell: (row) => (
        <span className="block max-w-[18rem] truncate" title={row.note ?? ""}>
          {row.note || "—"}
        </span>
      ),
    },
    {
      key: "link",
      header: t("linkedTo"),
      cell: (row) => {
        if (row.purchase_id) {
          return (
            <Link
              className="whitespace-nowrap underline-offset-4 hover:underline"
              href={`/purchases/${row.purchase_id}`}
            >
              {t("purchase")} #{row.purchase_id}
            </Link>
          );
        }

        if (row.sale_id) {
          return (
            <Link
              className="whitespace-nowrap underline-offset-4 hover:underline"
              href={`/sales/${row.sale_id}`}
            >
              {t("sale")} #{row.sale_id}
            </Link>
          );
        }

        return <Badge variant="outline">{t("general")}</Badge>;
      },
    },
    {
      key: "created_by",
      header: t("createdBy"),
      cell: (row) => (
        <span className="whitespace-nowrap">
          {creatorLabel(row.created_by)}
        </span>
      ),
    },
    {
      key: "actions",
      header: tCommon("actions"),
      className: "text-right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1">
          {row.deleted_at ? (
            <Badge variant="secondary">{tCommon("deleted")}</Badge>
          ) : null}

          {!row.deleted_at ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={tCommon("edit")}
              title={tCommon("edit")}
              onClick={() => setDialog({ mode: "edit", expense: row })}
            >
              <Pencil aria-hidden="true" />
            </Button>
          ) : null}

          {isOwner && !row.deleted_at ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={tCommon("delete")}
              title={tCommon("delete")}
              onClick={() => setPendingAction({ type: "delete", expense: row })}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          ) : null}

          {isOwner && row.deleted_at ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={tCommon("restore")}
              title={tCommon("restore")}
              onClick={() => setPendingAction({ type: "restore", expense: row })}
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
        title={t("pageTitle")}
        description={t("description")}
        actions={
          <Button type="button" onClick={() => setDialog({ mode: "create" })}>
            <Plus aria-hidden="true" />
            {t("new")}
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <FilterField label={tCommon("search")}>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                resetPage();
              }}
              placeholder={t("searchNote")}
              className="pl-8"
            />
          </div>
        </FilterField>

        <FilterField label={tCommon("from")}>
          <Input
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              resetPage();
            }}
          />
        </FilterField>

        <FilterField label={tCommon("to")}>
          <Input
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              resetPage();
            }}
          />
        </FilterField>

        <FilterField label={t("category")}>
          <Select
            value={category}
            onValueChange={(value) => {
              setCategory(value as "all" | ExpenseCategory);
              resetPage();
            }}
          >
            <SelectTrigger aria-label={t("category")} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tCommon("all")}</SelectItem>
              {CATEGORIES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`categories.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label={t("linkFilter")}>
          <Select
            value={link}
            onValueChange={(value) => {
              setLink(value as ExpenseLinkFilter);
              resetPage();
            }}
          >
            <SelectTrigger aria-label={t("linkFilter")} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tCommon("all")}</SelectItem>
              <SelectItem value="general">{t("general")}</SelectItem>
              <SelectItem value="linked">{t("linked")}</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>

        {isOwner ? (
          <FilterField label={t("createdBy")}>
            <Select
              value={createdBy}
              onValueChange={(value) => {
                setCreatedBy(value);
                resetPage();
              }}
            >
              <SelectTrigger aria-label={t("createdBy")} className="w-full">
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
          </FilterField>
        ) : null}

        {isOwner ? (
          <FilterField label={t("showDeleted")}>
            <Select
              value={trashed}
              onValueChange={(value) => {
                setTrashed(value as TrashedFilter);
                resetPage();
              }}
            >
              <SelectTrigger aria-label={t("showDeleted")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">{t("activeOnly")}</SelectItem>
                <SelectItem value="with">{t("allRecords")}</SelectItem>
                <SelectItem value="only">{t("deletedOnly")}</SelectItem>
              </SelectContent>
            </Select>
          </FilterField>
        ) : null}

        <FilterField label={t("sortBy")}>
          <div className="flex gap-2">
            <Select
              value={sort}
              onValueChange={(value) => {
                setSort(value as SortField);
                resetPage();
              }}
            >
              <SelectTrigger aria-label={t("sortBy")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="expense_date">{t("date")}</SelectItem>
                <SelectItem value="category">{t("category")}</SelectItem>
                <SelectItem value="amount">{t("amount")}</SelectItem>
                <SelectItem value="created_at">{t("createdAt")}</SelectItem>
                <SelectItem value="updated_at">{t("updatedAt")}</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="icon"
              variant="outline"
              aria-label={
                direction === "asc" ? t("sortDescending") : t("sortAscending")
              }
              title={
                direction === "asc" ? t("sortDescending") : t("sortAscending")
              }
              onClick={() => {
                setDirection(direction === "asc" ? "desc" : "asc");
                resetPage();
              }}
            >
              {direction === "asc" ? (
                <ArrowUpAZ aria-hidden="true" />
              ) : (
                <ArrowDownAZ aria-hidden="true" />
              )}
            </Button>
          </div>
        </FilterField>

        <FilterField label={tCommon("rowsPerPage")}>
          <Select
            value={String(perPage)}
            onValueChange={(value) => {
              setPerPage(Number(value));
              resetPage();
            }}
          >
            <SelectTrigger aria-label={tCommon("rowsPerPage")} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => applyPreset("today")}>
          {tCommon("today")}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => applyPreset("week")}>
          {tCommon("thisWeek")}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => applyPreset("month")}>
          {tCommon("thisMonth")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
          {tCommon("clearFilters")}
        </Button>
      </div>

      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {tCommon("resultCount", { count: expenses.data?.meta.total ?? 0 })}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("pageTotal", { amount: formatKyats(pageTotal) })}
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        isLoading={expenses.isPending}
        emptyText={t("empty")}
        footer={
          rows.length > 0 ? (
            <tr>
              <td className="p-2 font-medium" colSpan={2}>
                {t("pageTotalLabel")}
              </td>
              <td className="p-2 text-right font-medium tabular-nums">
                {formatKyats(pageTotal)}
              </td>
              <td className="p-2 text-xs text-muted-foreground" colSpan={4}>
                {t("pageTotalHint")}
              </td>
            </tr>
          ) : undefined
        }
      />

      <Pagination meta={expenses.data?.meta} onPageChange={setPage} />

      {dialog ? (
        <ExpenseFormDialog
          expense={dialog.mode === "edit" ? dialog.expense : null}
          onClose={() => setDialog(null)}
          onSubmit={handleSubmit}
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
            ? t("restoreTitle")
            : t("deleteTitle")
        }
        description={
          pendingAction
            ? t(
                pendingAction.type === "restore"
                  ? "restoreConfirm"
                  : "deleteConfirm",
                { amount: formatKyats(pendingAction.expense.amount) },
              )
            : undefined
        }
        confirmLabel={
          pendingAction?.type === "restore"
            ? tCommon("restore")
            : tCommon("delete")
        }
        destructive={pendingAction?.type === "delete"}
        pending={isActionPending}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
