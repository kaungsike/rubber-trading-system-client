"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, CheckCircle2, HandCoins, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate, formatKyats } from "@/lib/format";

import { useOwedSellers } from "../hooks";

function displayDate(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return formatDate(new Date(year, (month ?? 1) - 1, day ?? 1));
}

export function OwedSellersScreen() {
  const t = useTranslations("paySellers");
  const tCommon = useTranslations("common");
  const [search, setSearch] = useState("");
  const query = useOwedSellers();

  const sellers = useMemo(() => {
    const rows = query.data ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => row.name.toLowerCase().includes(term));
  }, [query.data, search]);

  const totalOwed = useMemo(
    () => (query.data ?? []).reduce((sum, row) => sum + row.balanceKs, 0),
    [query.data],
  );

  return (
    <div className="mx-auto w-full max-w-[640px] space-y-5 px-4 py-4">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-12 w-12 shrink-0"
          asChild
        >
          <Link href="/" aria-label={tCommon("back")}>
            <ArrowLeft className="size-6" aria-hidden="true" />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
      </div>

      <div className="space-y-1 rounded-2xl border p-4">
        <p className="text-base text-muted-foreground">{t("totalOwed")}</p>
        <p className="text-3xl font-bold text-destructive tabular-nums">
          {formatKyats(totalOwed)}
        </p>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          inputMode="search"
          className="h-12 pl-11 text-lg"
        />
      </div>

      {query.isPending ? (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-20 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : query.isError || !query.data ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p role="alert" className="text-lg font-medium text-destructive">
            {t("genericError")}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-12 px-6 text-lg"
            onClick={() => void query.refetch()}
          >
            {tCommon("retry")}
          </Button>
        </div>
      ) : sellers.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <CheckCircle2 className="size-14 text-green-600" aria-hidden="true" />
          <p className="text-xl font-bold">
            {totalOwed > 0 ? tCommon("noData") : t("empty")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sellers.map((seller) => (
            <div
              key={seller.sellerId}
              className="flex items-center gap-3 rounded-2xl border p-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-lg font-bold">{seller.name}</p>
                <p className="text-xl font-bold text-destructive tabular-nums">
                  {formatKyats(seller.balanceKs)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("vouchersCount", { count: seller.unpaidCount })}
                  {seller.oldestDate
                    ? ` · ${t("oldestUnpaid", { date: displayDate(seller.oldestDate) })}`
                    : ""}
                </p>
              </div>
              <Button type="button" className="h-12 shrink-0 px-5 text-lg" asChild>
                <Link href={`/pay-sellers/${seller.sellerId}`}>
                  <HandCoins className="mr-1 size-5" aria-hidden="true" />
                  {t("pay")}
                </Link>
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
