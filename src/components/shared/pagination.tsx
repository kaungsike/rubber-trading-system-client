"use client";

import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Meta } from "@/lib/api-contracts";

type PaginationProps = {
  meta?: Meta;
  onPageChange: (page: number) => void;
  showPerPageSelect?: boolean;
  perPage?: number;
  onPerPageChange?: (perPage: number) => void;
  totalItems?: number;
};

export function Pagination({
  meta,
  onPageChange,
  showPerPageSelect = false,
  perPage,
  onPerPageChange,
  totalItems,
}: PaginationProps) {
  const t = useTranslations("pagination");

  if (!meta || meta.last_page <= 1) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
      <p className="text-sm text-muted-foreground">
        {t("summary", {
          total: totalItems ?? meta.total,
          page: meta.current_page,
          lastPage: meta.last_page,
        })}
      </p>
      <div className="flex items-center gap-2">
        {showPerPageSelect && onPerPageChange && perPage && (
          <Select value={String(perPage)} onValueChange={(v) => onPerPageChange(Number(v))}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10</SelectItem>
              <SelectItem value="20">20</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.current_page <= 1}
          onClick={() => onPageChange(meta.current_page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
          {t("previous")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.current_page >= meta.last_page}
          onClick={() => onPageChange(meta.current_page + 1)}
        >
          {t("next")}
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
