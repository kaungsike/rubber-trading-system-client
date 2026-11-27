"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";

import { usePurchase } from "../hooks";

import { PurchaseForm } from "./purchase-form";

type PurchaseEditProps = { id: number | string };

export function PurchaseEdit({ id }: PurchaseEditProps) {
  const t = useTranslations("purchases");
  const query = usePurchase(id);

  if (query.isPending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t("loadingDetail")}
      </p>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("notFound")} />
        <Button type="button" variant="outline" asChild>
          <Link href="/purchases">
            <ArrowLeft aria-hidden="true" />
            {t("backToList")}
          </Link>
        </Button>
      </div>
    );
  }

  const purchase = query.data;
  const hasPayments = (purchase.payments?.length ?? 0) > 0;
  const hasUsedStock = (purchase.items ?? []).some(
    (item) => Number(item.remaining_lb) < Number(item.weight_in_lb),
  );

  const lockedReasons = [
    hasPayments ? t("reasonPayments") : null,
    hasUsedStock ? t("reasonStock") : null,
  ].filter((reason): reason is string => reason !== null);

  return <PurchaseForm mode="edit" purchase={purchase} lockedReasons={lockedReasons} />;
}
