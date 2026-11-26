"use client";

import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";

type StatusBadgeProps = {
  isActive: boolean;
  isDeleted?: boolean;
};

export function StatusBadge({ isActive, isDeleted = false }: StatusBadgeProps) {
  const t = useTranslations("status");

  if (isDeleted) {
    return <Badge variant="secondary">{t("deleted")}</Badge>;
  }

  return isActive ? (
    <Badge variant="default">{t("active")}</Badge>
  ) : (
    <Badge variant="outline">{t("inactive")}</Badge>
  );
}
