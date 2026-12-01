"use client";

import { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Download, ChevronDown, ChevronUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { formatKyats, formatLb, formatDate } from "@/lib/format";
import { useSellers } from "@/hooks/use-master-data";
import { useRubberTypes } from "@/hooks/use-master-data";

import {
  useStockSummary,
  useStockLots,
  useStockLotDetail,
} from "@/features/stock/hooks";
import type { StockLotsParams, StockLot, StockLotDetail } from "@/features/stock/types";
import {
  StockSummaryCards,
  StockLotsTable,
  StockFilters,
  StockLotDetailDrawer,
} from "@/features/stock/components";

const DEFAULT_PAGE_SIZE = 20;

export default function StockPage() {
  const t = useTranslations("stock");
  const tCommon = useTranslations("common");

  const [filters, setFilters] = useState<StockLotsParams>({
    page: 1,
    per_page: DEFAULT_PAGE_SIZE,
    sort: "purchase_date",
    direction: "asc",
    in_stock_only: true,
  });
  const [showEmpty, setShowEmpty] = useState(false);
  const [selectedLotId, setSelectedLotId] = useState<number | string | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: "asc" | "desc" }>({
    key: "purchase_date",
    direction: "asc",
  });

  const summary = useStockSummary();
  const lotsQuery = useStockLots(filters);
  const lotDetail = useStockLotDetail(selectedLotId, !!selectedLotId);

  const sellers = useSellers({ per_page: 1000, is_active: true, trashed: "with" });
  const rubberTypes = useRubberTypes({ per_page: 1000, is_active: true, trashed: "with" });

  const handleFilterChange = useCallback((newFilters: StockLotsParams) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
  }, []);

  const handleSort = useCallback((key: string) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
    setFilters((prev) => ({
      ...prev,
      sort: key,
      direction: prev.sort === key && prev.direction === "asc" ? "desc" : "asc",
      page: 1,
    }));
  }, []);

  const handleRowClick = useCallback((lot: StockLot) => {
    setSelectedLotId(lot.id);
  }, []);

  const handleExportCsv = useCallback(async () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== "") {
        params.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
      }
    });
    params.set("format", "csv");

    try {
      const response = await fetch(`/api/stock/lots?${params.toString()}`, {
        headers: { Accept: "text/csv" },
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `stock-lots-${new Date().toISOString().split("T")[0]}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }
    } catch {
      // Error handling could be added here
    }
  }, [filters]);

  const isPending = summary.isPending || lotsQuery.isPending || sellers.isPending || rubberTypes.isPending;

  if (isPending && !summary.data && !lotsQuery.data) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="h-24 w-full rounded-md border bg-muted" />
            </div>
          ))}
        </div>
        <div className="animate-pulse rounded-md border bg-muted h-64" />
      </div>
    );
  }

  if (summary.isError || lotsQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <div className="rounded-md border p-6 text-center text-destructive">
          <p>{t("error.loading")}</p>
          <Button
            variant="outline"
            className="mt-3"
            onClick={() => {
              summary.refetch();
              lotsQuery.refetch();
            }}
          >
            {tCommon("retry")}
          </Button>
        </div>
      </div>
    );
  }

  const summaryData = summary.data;
  const lotsData = lotsQuery.data;
  const sellersData = sellers.data?.items ?? [];
  const rubberTypesData = rubberTypes.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={!lotsData?.items.length}>
              <Download className="size-3.5 mr-1.5" aria-hidden="true" />
              {t("exportCsv")}
            </Button>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showEmpty}
                onChange={(e) => setShowEmpty(e.target.checked)}
                className="rounded border-input"
              />
              {t("filters.showEmpty")}
            </label>
          </div>
        }
      />

      {summaryData && (
        <StockSummaryCards
          summary={summaryData.summary}
          grandTotal={summaryData.grand_total}
          showEmpty={showEmpty}
        />
      )}

      <StockFilters
        filters={filters}
        onChange={handleFilterChange}
        rubberTypes={rubberTypesData.map((rt) => ({
          id: Number(rt.id),
          code: rt.code,
          name_en: rt.name_en,
          name_my: rt.name_my,
        }))}
        sellers={sellersData.map((s) => ({ id: Number(s.id), name: s.name }))}
        isPending={isPending}
      />

      <div className="rounded-md border">
        {lotsData && (
          <>
            <StockLotsTable
              lots={lotsData.items}
              isLoading={lotsQuery.isPending}
            />
            <Pagination
              meta={lotsData.meta}
              onPageChange={(page) => setFilters((prev: StockLotsParams) => ({ ...prev, page }))}
              showPerPageSelect
              perPage={lotsData.meta.per_page}
              onPerPageChange={(perPage) =>
                setFilters((prev: StockLotsParams) => ({ ...prev, per_page: perPage, page: 1 }))
              }
              totalItems={lotsData.meta.total}
            />
          </>
        )}
      </div>

      <StockLotDetailDrawer
        lot={lotDetail.data ?? null}
        open={!!selectedLotId}
        onOpenChange={(open) => {
          if (!open) setSelectedLotId(null);
        }}
      />
    </div>
  );
}