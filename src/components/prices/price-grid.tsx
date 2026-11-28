"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Save } from "lucide-react";
import { toast } from "sonner";

import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { queryKeys, useDailyPriceGrid } from "@/hooks/use-master-data";
import { isLocale } from "@/i18n/config";
import type { DailyPriceCell, PriceInput } from "@/lib/api-contracts";
import { localizedName } from "@/lib/locale-name";
import { dailyPricesApi } from "@/lib/master-data-api";
import { useWarnBeforeLeaving } from "@/lib/use-warn-before-leaving";

const PRICE_HISTORY_ROOT_KEY = ["daily-prices", "history"] as const;
const LATEST_PRICES_ROOT_KEY = ["daily-prices", "latest"] as const;

type PriceRow = {
  price: string;
  note: string;
};

type PriceGridProps = {
  date: string;
  onCopy: () => void;
};

export function PriceGrid({ date, onCopy }: PriceGridProps) {
  const t = useTranslations("prices");
  const localeValue = useLocale();
  const locale = isLocale(localeValue) ? localeValue : "en";
  const queryClient = useQueryClient();

  const gridQuery = useDailyPriceGrid(date);
  // Store only user edits; server values stay the source of truth.
  const [edits, setEdits] = useState<Record<string, Partial<PriceRow>>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useWarnBeforeLeaving(Object.keys(edits).length > 0);

  function displayedRow(item: DailyPriceCell): PriceRow {
    const key = String(item.rubber_type_id);

    return {
      price: item.price_per_lb === null ? "" : String(item.price_per_lb),
      note: item.note ?? "",
      ...edits[key],
    };
  }

  function updateRow(
    rubberTypeId: DailyPriceCell["rubber_type_id"],
    patch: Partial<PriceRow>,
  ) {
    const key = String(rubberTypeId);

    setEdits((previous) => ({
      ...previous,
      [key]: { ...(previous[key] ?? {}), ...patch },
    }));

    if (patch.price !== undefined) {
      setRowErrors((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });
    }
  }

  async function handleSave() {
    const items = gridQuery.data?.items ?? [];
    const prices: PriceInput[] = [];
    const errors: Record<string, string> = {};

    items.forEach((item) => {
      const key = String(item.rubber_type_id);
      const rawPrice = displayedRow(item).price.trim();

      if (rawPrice === "") {
        // Blank means "no price yet". A saved price cannot be cleared because
        // the API has no single-price delete endpoint.
        if (item.price_per_lb !== null) {
          errors[key] = t("priceRequired");
        }
        return;
      }

      const price = Number(rawPrice);

      if (!/^\d+$/.test(rawPrice) || !Number.isInteger(price) || price <= 0) {
        errors[key] = t("priceRequired");
        return;
      }

      prices.push({
        rubber_type_id: item.rubber_type_id,
        price_per_lb: price,
        note: displayedRow(item).note.trim() || null,
      });
    });

    setRowErrors(errors);

    if (Object.keys(errors).length > 0 || prices.length === 0) {
      toast.error(t("priceRequired"));
      return;
    }

    setSaving(true);

    try {
      await dailyPricesApi.upsert(date, prices);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.priceGrid(date) }),
        queryClient.invalidateQueries({ queryKey: PRICE_HISTORY_ROOT_KEY }),
        queryClient.invalidateQueries({ queryKey: LATEST_PRICES_ROOT_KEY }),
      ]);

      // The refetch above now holds the saved values, so local edits can go.
      setEdits({});
      setRowErrors({});
      toast.success(t("saved"));
    } catch {
      // The API interceptor already shows the error toast.
    } finally {
      setSaving(false);
    }
  }

  const columns: DataTableColumn<DailyPriceCell>[] = [
    {
      key: "rubber_type",
      header: t("rubberType"),
      cell: (row) => (
        <div className="flex flex-col">
          <span className="font-medium">
            {localizedName(locale, row.name_en, row.name_my)}
          </span>
          <span className="font-mono text-xs text-muted-foreground">
            {row.code}
          </span>
        </div>
      ),
    },
    {
      key: "price_per_lb",
      header: t("pricePerLb"),
      cell: (row) => {
        const key = String(row.rubber_type_id);
        const error = rowErrors[key];

        return (
          <div className="w-40 space-y-1">
            <Input
              inputMode="numeric"
              autoComplete="off"
              aria-label={`${t("pricePerLb")} ${row.code}`}
              aria-invalid={Boolean(error)}
              value={displayedRow(row).price}
              placeholder="0"
              onChange={(event) =>
                updateRow(row.rubber_type_id, { price: event.target.value })
              }
            />
            {error ? (
              <p className="text-xs text-destructive">{error}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "note",
      header: t("note"),
      cell: (row) => {
        return (
          <Input
            aria-label={`${t("note")} ${row.code}`}
            value={displayedRow(row).note}
            onChange={(event) =>
              updateRow(row.rubber_type_id, { note: event.target.value })
            }
          />
        );
      },
    },
  ];

  const items = gridQuery.data?.items ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>{t("grid")}</CardTitle>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!date || saving}
            onClick={onCopy}
          >
            <Copy aria-hidden="true" />
            {t("copy")}
          </Button>
          <Button
            type="button"
            disabled={!date || saving || gridQuery.isPending}
            onClick={handleSave}
          >
            <Save aria-hidden="true" />
            {t("save")}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 && !gridQuery.isPending ? (
          <p className="text-sm text-muted-foreground">{t("noRows")}</p>
        ) : null}
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(row) => row.rubber_type_id}
          isLoading={gridQuery.isPending}
        />
      </CardContent>
    </Card>
  );
}
