"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/data-table";
import { Pagination } from "@/components/shared/pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDailyPriceHistory, useRubberTypes } from "@/hooks/use-master-data";
import { isLocale } from "@/i18n/config";
import type {
  DailyPrice,
  ListParams,
  PriceHistoryParams,
  RubberType,
} from "@/lib/api-contracts";
import { formatDate, formatKyats } from "@/lib/format";
import { localizedName } from "@/lib/locale-name";

const HISTORY_PER_PAGE = 15;
const RUBBER_TYPE_OPTIONS_PARAMS: ListParams = {
  per_page: 100,
  is_active: undefined,
  trashed: "with",
};

export function PriceHistory() {
  const t = useTranslations("prices");
  const tCommon = useTranslations("common");
  const localeValue = useLocale();
  const locale = isLocale(localeValue) ? localeValue : "en";

  const [rubberTypeId, setRubberTypeId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const historyParams = useMemo<PriceHistoryParams>(
    () => ({
      rubber_type_id: rubberTypeId || undefined,
      from: from || undefined,
      to: to || undefined,
      page,
      per_page: HISTORY_PER_PAGE,
    }),
    [from, page, rubberTypeId, to],
  );

  const historyQuery = useDailyPriceHistory(historyParams);
  const rubberTypesQuery = useRubberTypes(RUBBER_TYPE_OPTIONS_PARAMS);

  const rubberTypes = rubberTypesQuery.data?.items;
  const rubberTypeById = useMemo(() => {
    const map = new Map<string, RubberType>();

    rubberTypes?.forEach((item) => {
      map.set(String(item.id), item);
    });

    return map;
  }, [rubberTypes]);

  const columns: DataTableColumn<DailyPrice>[] = [
    {
      key: "date",
      header: t("date"),
      cell: (row) => (
        <span className="whitespace-nowrap">
          {formatDate(`${row.price_date}T00:00:00`)}
        </span>
      ),
    },
    {
      key: "rubber_type",
      header: t("rubberType"),
      cell: (row) => {
        const rubberType = rubberTypeById.get(String(row.rubber_type_id));

        if (!rubberType) {
          return <span className="text-muted-foreground">—</span>;
        }

        return (
          <div className="flex flex-col">
            <span className="font-medium">
              {localizedName(locale, rubberType.name_en, rubberType.name_my)}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {rubberType.code}
            </span>
          </div>
        );
      },
    },
    {
      key: "price_per_lb",
      header: t("pricePerLb"),
      cell: (row) => (
        <span className="tabular-nums">{formatKyats(row.price_per_lb)}</span>
      ),
    },
    {
      key: "note",
      header: t("note"),
      cell: (row) => (
        <span className={row.note ? "" : "text-muted-foreground"}>
          {row.note ?? "—"}
        </span>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("history")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <Label>{t("rubberType")}</Label>
            <Select
              value={rubberTypeId || "all"}
              onValueChange={(value) => {
                setRubberTypeId(value === "all" ? "" : value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tCommon("all")}</SelectItem>
                {rubberTypes?.map((rubberType) => (
                  <SelectItem
                    key={rubberType.id}
                    value={String(rubberType.id)}
                  >
                    {localizedName(
                      locale,
                      rubberType.name_en,
                      rubberType.name_my,
                    )}{" "}
                    ({rubberType.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="history-from">{t("from")}</Label>
            <Input
              id="history-from"
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="history-to">{t("to")}</Label>
            <Input
              id="history-to"
              type="date"
              value={to}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={historyQuery.data?.items ?? []}
          rowKey={(row) => row.id}
          isLoading={historyQuery.isPending}
        />
        <Pagination
          meta={historyQuery.data?.meta}
          onPageChange={setPage}
        />
      </CardContent>
    </Card>
  );
}
