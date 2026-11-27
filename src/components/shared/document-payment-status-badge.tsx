"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";

export type PaymentStatus = "unpaid" | "partial" | "paid";

type DocumentPaymentStatusBadgeProps = {
  status: PaymentStatus | string;
  isDeleted?: boolean;
};

export function DocumentPaymentStatusBadge({
  status,
  isDeleted = false,
}: DocumentPaymentStatusBadgeProps) {
  const t = useTranslations("paymentStatus");

  if (isDeleted) {
    return <Badge variant="secondary">{t("deleted")}</Badge>;
  }

  const key =
    status === "paid" || status === "partial" || status === "unpaid"
      ? status
      : "unpaid";
  const variant =
    key === "paid" ? "default" : key === "partial" ? "secondary" : "outline";

  return <Badge variant={variant}>{t(key)}</Badge>;
}
