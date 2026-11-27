"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";

import type { PurchaseStatus } from "../types";

export function PurchaseStatusBadge({ status }: { status: PurchaseStatus }) {
  const t = useTranslations("purchases");

  const variant =
    status === "paid" ? "default" : status === "partial" ? "secondary" : "outline";

  return <Badge variant={variant}>{t(`status${status[0].toUpperCase()}${status.slice(1)}` as "statusPaid" | "statusPartial" | "statusUnpaid")}</Badge>;
}
