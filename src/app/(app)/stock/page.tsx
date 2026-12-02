"use client";

import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";

import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { ErrorBoundary } from "@/components/shared/error-boundary";
import { useSellers } from "@/hooks/use-master-data";
import { useRubberTypes } from "@/hooks/use-master-data";

import {
  useStockSummary,
  useStockLots,
  useStockLotDetail,
} from "@/features/stock/hooks";
import type { StockLotsParams } from "@/features/stock/types";
import { isStockSummaryResponse, selectStockSummary } from "@/features/stock/utils";
import {
  StockSummaryCards,
  StockLotsTable,
  StockFilters,
  StockLotDetailDrawer,
} from "@/features/stock/components";

const DEFAULT_PAGE_SIZE = 20;

function StockErrorFallback({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("stock");
  const tCommon = useTranslations("common");

  return (
    <div className="rounded-md border p-6 text-center text-destructive">
      <p>{t("error.loading")}</p>
      <Button variant="outline" className="mt-3" onClick={onRetry}>
        {tCommon("retry")}
      </Button>
    </div>
  );
}

export default function StockPage() {
  const t = useTranslations("stock");

  const [filters, setFilters] = useState<StockLotsParams>({
    page: 1,
    per_page: DEFAULT_PAGE_SIZE,
    sort: "purchase_date",
    direction: "asc",
    in_stock_only: true,
  });
  const [showEmpty, setShowEmpty] = useState(false);
  const [selectedLotId, setSelectedLotId] = useState<number | string | null>(null);

  const summary = useStockSummary();
  const lotsQuery = useStockLots(filters);
  const lotDetail = useStockLotDetail(selectedLotId, !!selectedLotId);

  const sellers = useSellers({ per_page: 1000, is_active: true, trashed: "with" });
  const rubberTypes = useRubberTypes({ per_page: 1000, is_active: true, trashed: "with" });

  const handleFilterChange = useCallback((newFilters: StockLotsParams) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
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

  // A defined-but-malformed payload (e.g. missing `items`) is an error state,
  // not an empty state — never let it reach `.filter`/`.map` and crash.
  const summaryShapeInvalid =
    summary.data !== undefined && !isStockSummaryResponse(summary.data);
  const lotsShapeInvalid =
    lotsQuery.data !== undefined &&
    (!lotsQuery.data || !Array.isArray(lotsQuery.data.items));

  const retry = useCallback(() => {
    summary.refetch();
    lotsQuery.refetch();
    sellers.refetch();
    rubberTypes.refetch();
  }, [summary, lotsQuery, sellers, rubberTypes]);

  const content = (() => {
    if (isPending && !summary.data && !lotsQuery.data) {
      return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="h-24 w-full rounded-md border bg-muted" />
            </div>
          ))}
        </div>
      );
    }

    if (summary.isError || lotsQuery.isError || summaryShapeInvalid || lotsShapeInvalid) {
      return <StockErrorFallback onRetry={retry} />;
    }

    const { summary: summaryRows, grandTotal } = selectStockSummary(summary.data);
    const lotsData = lotsQuery.data;
    const sellersData = sellers.data?.items ?? [];
    const rubberTypesData = rubberTypes.data?.items ?? [];

    return (
      <>
        {summary.data !== undefined && (
          <StockSummaryCards
            summary={summaryRows}
            grandTotal={grandTotal}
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
      </>
    );
  })();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={!lotsQuery.data?.items.length}
            >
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

      <ErrorBoundary fallback={<StockErrorFallback onRetry={() => window.location.reload()} />}>
        {content}
      </ErrorBoundary>
    </div>
  );
}