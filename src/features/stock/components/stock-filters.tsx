"use client";

import { useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import { Calendar, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { FilterField } from "@/components/shared/filter-field";
import { formatDate } from "@/lib/format";
import type { StockLotsParams } from "../types";

type StockFiltersProps = {
  filters: StockLotsParams;
  onChange: (filters: StockLotsParams) => void;
  rubberTypes: Array<{ id: number; code: string; name_en: string; name_my: string | null }>;
  sellers: Array<{ id: number; name: string }>;
  isPending: boolean;
};

type QuickRangeKey = "today" | "this_week" | "this_month";

const QUICK_RANGES: Array<{ key: QuickRangeKey; label: string }> = [
  { key: "today", label: "common.today" },
  { key: "this_week", label: "common.thisWeek" },
  { key: "this_month", label: "common.thisMonth" },
];

export function StockFilters({
  filters,
  onChange,
  rubberTypes,
  sellers,
  isPending,
}: StockFiltersProps) {
  const t = useTranslations("stock");
  const tCommon = useTranslations("common");

  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");

  const handleFilterChange = useCallback(
    (newFilters: Partial<StockLotsParams>) => {
      onChange({ ...filters, ...newFilters, page: 1 });
    },
    [filters, onChange]
  );

  const applyQuickRange = useCallback(
    (preset: QuickRangeKey) => {
      const today = new Date();
      const yangonOffset = 6.5 * 60 * 60 * 1000; // UTC+6:30
      const yangonNow = new Date(today.getTime() + yangonOffset);
      const format = (d: Date) => d.toISOString().split("T")[0];

      let from: string;
      const to = format(yangonNow);

      switch (preset) {
        case "today":
          from = format(yangonNow);
          break;
        case "this_week": {
          const day = yangonNow.getDay(); // 0 = Sunday
          const diff = day === 0 ? 6 : day - 1; // Monday = 0
          const monday = new Date(yangonNow);
          monday.setDate(yangonNow.getDate() - diff);
          from = format(monday);
          break;
        }
        case "this_month":
          from = format(new Date(yangonNow.getFullYear(), yangonNow.getMonth(), 1));
          break;
      }

      setFromDate(from);
      setToDate(to);
      handleFilterChange({ from, to });
    },
    [handleFilterChange]
  );

  const clearFilters = useCallback(() => {
    handleFilterChange({
      rubber_type_id: undefined,
      seller_id: undefined,
      from: undefined,
      to: undefined,
      voucher_no: undefined,
      q: undefined,
      include_empty: undefined,
      sort: undefined,
      direction: undefined,
    });
    setFromDate("");
    setToDate("");
  }, [handleFilterChange]);

  return (
    <div className="flex flex-col gap-4 p-4 border rounded-lg bg-card">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">{t("filters.title")}</h3>
        <Button type="button" variant="ghost" size="sm" onClick={clearFilters} disabled={isPending}>
          <X className="size-3.5 mr-1" aria-hidden="true" />
          {tCommon("clearFilters")}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FilterField label={t("filters.rubberType")}>
          <Select value={String(filters.rubber_type_id ?? "")} onValueChange={(v) => handleFilterChange({ rubber_type_id: v || undefined })} disabled={isPending}>
            <SelectTrigger>
              <SelectValue placeholder={t("filters.allTypes")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">{t("filters.allTypes")}</SelectItem>
              {rubberTypes.map((rt) => (
                <SelectItem key={rt.id} value={String(rt.id)}>
                  {rt.code} - {rt.name_en}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label={t("filters.seller")}>
          <Select value={String(filters.seller_id ?? "")} onValueChange={(v) => handleFilterChange({ seller_id: v || undefined })} disabled={isPending}>
            <SelectTrigger>
              <SelectValue placeholder={t("filters.allSellers")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">{t("filters.allSellers")}</SelectItem>
              {sellers.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label={t("filters.voucherNo")}>
          <Input
            placeholder={t("filters.voucherPlaceholder")}
            value={filters.voucher_no ?? ""}
            onChange={(e) => handleFilterChange({ voucher_no: e.target.value || undefined })}
            disabled={isPending}
          />
        </FilterField>

        <FilterField label={t("filters.includeEmpty")}>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(filters.include_empty)}
              onChange={(e) => handleFilterChange({ include_empty: e.target.checked })}
              disabled={isPending}
              className="rounded border-input"
            />
            <span className="text-sm">{t("filters.includeEmptyLabel")}</span>
          </label>
        </FilterField>
      </div>

      <div className="border-t pt-3">
        <label className="block text-xs text-muted-foreground mb-2">{t("filters.dateRange")}</label>
        <div className="flex flex-col sm:flex-row gap-3 items-end">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full sm:w-auto justify-start" disabled={isPending}>
                <Calendar className="size-3.5 mr-2" aria-hidden="true" />
                {fromDate ? formatDate(fromDate) : t("filters.fromPlaceholder")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" sideOffset={5}>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  handleFilterChange({ from: e.target.value || undefined });
                }}
                className="rounded-md border p-2 text-sm"
                disabled={isPending}
              />
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full sm:w-auto justify-start" disabled={isPending}>
                <Calendar className="size-3.5 mr-2" aria-hidden="true" />
                {toDate ? formatDate(toDate) : t("filters.toPlaceholder")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" sideOffset={5}>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  handleFilterChange({ to: e.target.value || undefined });
                }}
                className="rounded-md border p-2 text-sm"
                disabled={isPending}
              />
            </PopoverContent>
          </Popover>

          <div className="flex flex-wrap gap-2">
            {QUICK_RANGES.map((range) => (
              <Button
                key={range.key}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => applyQuickRange(range.key)}
                disabled={isPending}
              >
                {t(range.label)}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}