"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  ReceiptText,
  ShoppingCart,
  Tags,
  TrendingUp,
  Package,
} from "lucide-react";

import { DocumentPaymentStatusBadge } from "@/components/shared/document-payment-status-badge";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLatestPrices } from "@/hooks/use-master-data";
import { todayInYangon } from "@/lib/date";
import { formatKyats, formatLb } from "@/lib/format";

import {
  useDashboardReport,
  useProfitReport,
} from "@/features/reports/hooks";
import { formatPlainDate } from "@/features/reports/period";
import type {
  DashboardRecentPurchase,
  DashboardRecentSale,
} from "@/features/reports/types";

function StatCard({
  label,
  value,
  hint,
  negative = false,
}: {
  label: string;
  value: string;
  hint?: string;
  negative?: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p
          className={`mt-1 text-lg font-semibold tabular-nums ${negative ? "text-destructive" : ""}`}
        >
          {value}
        </p>
        {hint ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function RecentList<T extends DashboardRecentPurchase | DashboardRecentSale>({
  rows,
  href,
  emptyLabel,
  partyLabel,
}: {
  rows: T[];
  href: (row: T) => string;
  emptyLabel: string;
  partyLabel: string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }

  return (
    <ul className="divide-y">
      {rows.map((row) => (
        <li
          key={row.id}
          className="flex items-center justify-between gap-3 py-2 text-sm"
        >
          <div className="min-w-0 space-y-0.5">
            <Link
              className="font-medium underline-offset-4 hover:underline"
              href={href(row)}
            >
              {row.voucher_no}
            </Link>
            <p className="truncate text-xs text-muted-foreground">
              {row.party ?? "—"} · {formatPlainDate(row.date)} · {partyLabel}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="tabular-nums">{formatKyats(row.amount)}</span>
            <DocumentPaymentStatusBadge status={row.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function DashboardScreen() {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const tApi = useTranslations("api");

  const today = todayInYangon();
  const dashboard = useDashboardReport();
  const monthProfit = useProfitReport({ period: "this_month" });
  const latestPrices = useLatestPrices(today);

  const pricesMissing = Boolean(
    latestPrices.data &&
      latestPrices.data.items.some(
        (item) => item.price_date !== today || item.price_per_lb === null,
      ),
  );

  const quickActions = [
    { key: "newPurchase", href: "/purchases/new", icon: ShoppingCart },
    { key: "newSale", href: "/sales/new", icon: TrendingUp },
    { key: "prices", href: "/prices", icon: Tags },
    { key: "newExpense", href: "/expenses?new=1", icon: ReceiptText },
  ] as const;

  if (dashboard.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 7 }).map((_, index) => (
            <Skeleton key={index} className="h-24 w-full" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </div>
    );
  }

  if (dashboard.isError || !dashboard.data) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} description={t("description")} />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <AlertTriangle
              className="size-6 text-destructive"
              aria-hidden="true"
            />
            <p className="text-sm text-muted-foreground">
              {tApi("requestFailed")}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void dashboard.refetch()}
            >
              {tCommon("retry")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const data = dashboard.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <p className="text-sm text-muted-foreground">
            {t("asOf", { date: formatPlainDate(data.date) })}
          </p>
        }
      />

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {quickActions.map((action) => {
          const Icon = action.icon;

          return (
            <Button
              key={action.key}
              type="button"
              variant="outline"
              className="justify-start"
              asChild
            >
              <Link href={action.href}>
                <Icon aria-hidden="true" />
                {t(`quickActions.${action.key}`)}
              </Link>
            </Button>
          );
        })}
      </div>

      {pricesMissing ? (
        <div className="flex flex-col gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <p className="text-sm font-medium">{t("pricesMissingTitle")}</p>
              <p className="text-xs text-muted-foreground">
                {t("pricesMissingDescription")}
              </p>
            </div>
          </div>
          <Button type="button" size="sm" asChild>
            <Link href="/prices">{t("setPrices")}</Link>
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("cards.todayPurchases")}
          value={formatKyats(data.today.purchases.total)}
          hint={t("cards.count", { count: data.today.purchases.count })}
        />
        <StatCard
          label={t("cards.todaySales")}
          value={formatKyats(data.today.sales.revenue)}
          hint={t("cards.count", { count: data.today.sales.count })}
        />
        <StatCard
          label={t("cards.todayNetProfit")}
          value={formatKyats(data.today.sales.net_profit)}
          negative={data.today.sales.net_profit < 0}
        />
        <StatCard
          label={t("cards.monthRevenue")}
          value={
            monthProfit.data
              ? formatKyats(monthProfit.data.metrics.revenue)
              : "—"
          }
          hint={`${formatPlainDate(data.this_month.from)} – ${formatPlainDate(data.this_month.to)}`}
        />
        <StatCard
          label={t("cards.monthNetProfit")}
          value={formatKyats(data.this_month.net_profit)}
          hint={`${formatPlainDate(data.this_month.from)} – ${formatPlainDate(data.this_month.to)}`}
          negative={data.this_month.net_profit < 0}
        />
        <StatCard
          label={t("cards.stock")}
          value={formatLb(data.stock.remaining_lb)}
          hint={formatKyats(data.stock.cost_value)}
        />
        <Link href="/stock" className="no-underline">
          <StatCard
            label={t("cards.stockValue")}
            value={formatKyats(data.stock.cost_value)}
            hint={formatLb(data.stock.remaining_lb)}
          />
        </Link>
        <StatCard
          label={t("cards.unpaidToSellers")}
          value={formatKyats(data.balances.unpaid_to_sellers)}
        />
        <StatCard
          label={t("cards.unreceivedFromBuyers")}
          value={formatKyats(data.balances.unreceived_from_buyers)}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <CardTitle className="text-base">{t("recentPurchases")}</CardTitle>
            <Button type="button" size="sm" variant="ghost" asChild>
              <Link href="/purchases">{t("viewPurchases")}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <RecentList
              rows={data.recent_purchases}
              href={(row) => `/purchases/${row.id}`}
              emptyLabel={tCommon("noData")}
              partyLabel={t("seller")}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <CardTitle className="text-base">{t("recentSales")}</CardTitle>
            <Button type="button" size="sm" variant="ghost" asChild>
              <Link href="/sales">{t("viewSales")}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <RecentList
              rows={data.recent_sales}
              href={(row) => `/sales/${row.id}`}
              emptyLabel={tCommon("noData")}
              partyLabel={t("buyer")}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
