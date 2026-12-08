"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, CheckCircle, ExternalLink } from "lucide-react";

import { useLatestPrices } from "@/hooks/use-master-data";
import { todayInYangon } from "@/lib/date";
import { formatKyats, formatLb } from "@/lib/format";
import { useTodayPurchasesByType, useSellersWithUnpaid } from "@/features/home";
import { useAuth } from "@/lib/auth-store";

function Greeting() {
  const t = useTranslations("home");
  const { role } = useAuth();

  const today = todayInYangon();
  const dateStr = format(today, "do MMMM yyyy");
  const roleLabel = role === "owner" ? t("roleOwner") : t("roleAccountant");

  return (
    <div className="space-y-1">
      <h1 className="text-2xl font-bold tracking-tight">
        {t("greeting")}
      </h1>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <time dateTime={today}>{dateStr}</time>
        <span className="text-muted-foreground/50">·</span>
        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
          {roleLabel}
        </span>
      </div>
    </div>
  );
}

function PriceBanner() {
  const t = useTranslations("home");
  const today = todayInYangon();
  const latestPrices = useLatestPrices(today);

  if (latestPrices.isPending) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-amber-500/50 bg-amber-500/10 p-4">
        <Skeleton className="h-5 w-48" />
      </div>
    );
  }

  if (latestPrices.isError || !latestPrices.data) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4">
        <AlertTriangle className="size-5 shrink-0 text-destructive" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-medium">{t("priceBanner.missing")}</p>
          <p className="text-xs text-muted-foreground">
            {t("priceBanner.missingTypes", { types: "Unknown" })}
          </p>
        </div>
        <Button type="button" size="sm" asChild variant="outline">
          <Link href="/prices">{t("priceBanner.goToPrices")}</Link>
        </Button>
      </div>
    );
  }

  const data = latestPrices.data;
  const missingTypes = data.items
    .filter(
      (item) => item.price_date !== today || item.price_per_lb === null,
    )
    .map((item) => item.name_my ?? item.name_en);

  if (missingTypes.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-green-500/50 bg-green-500/10 p-4">
        <CheckCircle className="size-5 shrink-0 text-green-600" aria-hidden="true" />
        <p className="text-sm font-medium text-green-800">
          {t("priceBanner.allSet")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-amber-500/50 bg-amber-500/10 p-4">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-medium">{t("priceBanner.missing")}</p>
          <p className="text-xs text-muted-foreground">
            {t("priceBanner.missingTypes", { types: missingTypes.join(", ") })}
          </p>
        </div>
      </div>
      <Button type="button" size="sm" asChild variant="outline">
        <Link href="/prices">{t("priceBanner.goToPrices")}</Link>
      </Button>
    </div>
  );
}

function ActionButtons() {
  const t = useTranslations("home");
  const today = todayInYangon();
  const latestPrices = useLatestPrices(today);
  const pricesMissing =
    latestPrices.data?.items.some(
      (item: typeof latestPrices.data.items[0]) => item.price_date !== today || item.price_per_lb === null,
    ) ?? false;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Button
        type="button"
        size="lg"
        className="h-16 text-lg font-semibold"
        asChild
      >
        <Link href="/purchases/new">{t("buyRubber")}</Link>
      </Button>
      <Button
        type="button"
        size="lg"
        variant="outline"
        className="h-16 text-lg"
        asChild
      >
        <Link href="/prices">{t("viewPrices")}</Link>
      </Button>
      {pricesMissing && (
        <p className="sm:col-span-2 text-xs text-amber-600 flex items-center gap-1">
          <AlertTriangle className="size-3.5" aria-hidden="true" />
          {t("buyRubberHint")}
        </p>
      )}
    </div>
  );
}

function TodayPurchasesCard() {
  const t = useTranslations("home");
  const tCommon = useTranslations("common");
  const purchases = useTodayPurchasesByType();

  if (purchases.isPending) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">{t("todayPurchases.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
            <Skeleton className="h-32 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (purchases.isError || !purchases.data) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">{t("todayPurchases.title")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            {t("todayPurchases.empty")}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void purchases.refetch()}
          >
            {tCommon("retry")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const data = purchases.data;
  const items = data.items ?? [];

  const totalWeight = items.reduce((sum: number, item: typeof items[0]) => sum + Number(item.weight_lb), 0);
  const totalCost = items.reduce((sum: number, item: typeof items[0]) => sum + item.amount, 0);
  const totalPaid = items.reduce((sum: number, item: typeof items[0]) => sum + item.paid, 0);
  const totalRemaining = items.reduce((sum: number, item: typeof items[0]) => sum + item.balance, 0);

  if (items.length === 0) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">{t("todayPurchases.title")}</CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center text-muted-foreground">
          {t("todayPurchases.empty")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base">{t("todayPurchases.title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{t("todayPurchases.totalWeight")}</p>
            <p className="text-lg font-semibold tabular-nums">{formatLb(String(totalWeight))}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{t("todayPurchases.totalCost")}</p>
            <p className="text-lg font-semibold tabular-nums">{formatKyats(totalCost)}</p>
          </div>
          <div className="space-y-1 text-green-600">
            <p className="text-xs text-muted-foreground">{t("todayPurchases.paid")}</p>
            <p className="text-lg font-semibold tabular-nums">{formatKyats(totalPaid)}</p>
          </div>
          <div className="space-y-1 text-destructive">
            <p className="text-xs text-muted-foreground">{t("todayPurchases.remaining")}</p>
            <p className="text-lg font-semibold tabular-nums">{formatKyats(totalRemaining)}</p>
          </div>
        </div>

        <div className="space-y-2 border-t pt-4">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            {t("todayPurchases.byType")}
          </p>
          <div className="divide-y">
            {items.map((item: typeof items[0]) => (
              <div
                key={item.group}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{item.group}</p>
                </div>
                <div className="flex shrink-0 items-center gap-4 text-right">
                  <span className="tabular-nums w-20 text-nowrap">{formatLb(item.weight_lb)}</span>
                  <span className="tabular-nums w-24 text-nowrap">{formatKyats(item.amount)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SellersOwedCard() {
  const t = useTranslations("home");
  const tCommon = useTranslations("common");
  const balances = useSellersWithUnpaid();

  if (balances.isPending) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">{t("sellersOwed.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (balances.isError || !balances.data) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">{t("sellersOwed.title")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <AlertTriangle className="size-6 text-destructive" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            {t("sellersOwed.empty")}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void balances.refetch()}
          >
            {tCommon("retry")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const data = balances.data;
  const sellers = data.payables
    .filter((p: typeof data.payables[0]) => p.balance > 0)
    .sort((a: typeof data.payables[0], b: typeof data.payables[0]) => b.balance - a.balance)
    .slice(0, 5);

  if (sellers.length === 0) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
          <CardTitle className="text-base">{t("sellersOwed.title")}</CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center text-muted-foreground">
          {t("sellersOwed.empty")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base">{t("sellersOwed.title")}</CardTitle>
        <Button type="button" size="sm" variant="ghost" asChild>
          <Link href="/reports?tab=balances">
            {t("sellersOwed.seeAll")}
            <ExternalLink className="size-3 ml-1" aria-hidden="true" />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <div className="divide-y">
          {sellers.map((seller: typeof sellers[0]) => (
            <Link
              key={seller.party_id}
              href={`/sellers/${seller.party_id}`}
              className="flex items-center justify-between gap-3 py-2 text-sm hover:bg-accent/50 rounded-md px-2 transition-colors"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{seller.party ?? "—"}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2 text-destructive font-medium tabular-nums">
                {formatKyats(seller.balance)}
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function HomeScreen() {
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <Greeting />
      <PriceBanner />
      <ActionButtons />
      <div className="grid gap-4 lg:grid-cols-2">
        <TodayPurchasesCard />
        <SellersOwedCard />
      </div>
    </div>
  );
}