"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { Paginated } from "@/lib/api-contracts";
import { formatDate, formatKyats } from "@/lib/format";

type RecentPurchase = {
  id: number | string;
  voucher_no?: string | null;
  purchase_date?: string | null;
  total_amount?: number | string | null;
  seller?: { name?: string | null } | null;
};

type RecentSale = {
  id: number | string;
  voucher_no?: string | null;
  sale_date?: string | null;
  total_revenue?: number | string | null;
  total_amount?: number | string | null;
  buyer?: { name?: string | null } | null;
};

const recentListQuery = {
  per_page: 5,
  sort: "created_at",
  direction: "desc",
} as const;

export default function DashboardPage() {
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");
  const tApi = useTranslations("api");

  const purchasesQuery = useQuery({
    queryKey: ["dashboard", "purchases", recentListQuery],
    queryFn: () =>
      api
        .get<Paginated<RecentPurchase>>("/purchases", {
          params: recentListQuery,
        })
        .then((response) => response.data.items ?? []),
  });

  const salesQuery = useQuery({
    queryKey: ["dashboard", "sales", recentListQuery],
    queryFn: () =>
      api
        .get<Paginated<RecentSale>>("/sales", { params: recentListQuery })
        .then((response) => response.data.items ?? []),
  });

  const stockNotice = t.has("noEndpoint") ? t("noEndpoint") : t("unavailable");

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("stockTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{stockNotice}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <CardTitle className="text-base">{t("recentPurchases")}</CardTitle>
            <Button type="button" size="sm" variant="ghost" asChild>
              <Link href="/purchases">{t("viewPurchases")}</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {purchasesQuery.isPending ? (
              <p className="text-sm text-muted-foreground">
                {tCommon("loading")}
              </p>
            ) : purchasesQuery.isError ? (
              <p className="text-sm text-muted-foreground">
                {tApi("requestFailed")}
              </p>
            ) : purchasesQuery.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {tCommon("noData")}
              </p>
            ) : (
              <ul className="divide-y">
                {purchasesQuery.data.map((purchase) => (
                  <li
                    key={purchase.id}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <Link
                        className="font-medium underline-offset-4 hover:underline"
                        href={`/purchases/${purchase.id}`}
                      >
                        {purchase.voucher_no ?? `#${purchase.id}`}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {purchase.seller?.name ?? "—"} ·{" "}
                        {purchase.purchase_date
                          ? formatDate(purchase.purchase_date)
                          : "—"}
                      </p>
                    </div>
                    <span className="shrink-0 tabular-nums">
                      {purchase.total_amount == null
                        ? "—"
                        : formatKyats(purchase.total_amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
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
            {salesQuery.isPending ? (
              <p className="text-sm text-muted-foreground">
                {tCommon("loading")}
              </p>
            ) : salesQuery.isError ? (
              <p className="text-sm text-muted-foreground">
                {tApi("requestFailed")}
              </p>
            ) : salesQuery.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {tCommon("noData")}
              </p>
            ) : (
              <ul className="divide-y">
                {salesQuery.data.map((sale) => (
                  <li
                    key={sale.id}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <Link
                        className="font-medium underline-offset-4 hover:underline"
                        href={`/sales/${sale.id}`}
                      >
                        {sale.voucher_no ?? `#${sale.id}`}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {sale.buyer?.name ?? "—"} ·{" "}
                        {sale.sale_date ? formatDate(sale.sale_date) : "—"}
                      </p>
                    </div>
                    <span className="shrink-0 tabular-nums">
                      {sale.total_revenue == null
                        ? sale.total_amount == null
                          ? "—"
                          : formatKyats(sale.total_amount)
                        : formatKyats(sale.total_revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
