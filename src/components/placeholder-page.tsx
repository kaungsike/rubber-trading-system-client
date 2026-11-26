"use client";

import { useTranslations } from "next-intl";
import { Construction } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import type { NavKey } from "@/config/navigation";

export function PlaceholderPage({ titleKey }: { titleKey: NavKey }) {
  const tNav = useTranslations("nav");
  const t = useTranslations("placeholder");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">
          {tNav(titleKey)}
        </h2>
      </div>

      <Card>
        <CardContent className="flex min-h-[320px] flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Construction className="size-6" aria-hidden="true" />
          </div>
          <h3 className="text-lg font-medium">{t("title")}</h3>
          <p className="max-w-md text-sm text-muted-foreground">
            {t("description")}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
