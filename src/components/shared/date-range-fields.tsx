"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { FilterField } from "./filter-field";

type DateRangeFieldsProps = {
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onPreset: (preset: "today" | "week" | "month") => void;
  label: string;
};

export function DateRangeFields({
  from,
  to,
  onFromChange,
  onToChange,
  onPreset,
  label,
}: DateRangeFieldsProps) {
  const t = useTranslations("common");

  return (
    <div className="space-y-3">
      <FilterField label={label}>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={from}
            onChange={(event) => onFromChange(event.target.value)}
            aria-label={t("from")}
            className="w-40"
          />
          <span className="text-xs text-muted-foreground">{t("to")}</span>
          <Input
            type="date"
            value={to}
            onChange={(event) => onToChange(event.target.value)}
            aria-label={t("to")}
            className="w-40"
          />
        </div>
      </FilterField>

      <FilterField label={label}>
        <div className="flex flex-wrap gap-1">
          <Button type="button" variant="outline" size="sm" onClick={() => onPreset("today")}>
            {t("today")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onPreset("week")}>
            {t("thisWeek")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => onPreset("month")}>
            {t("thisMonth")}
          </Button>
        </div>
      </FilterField>
    </div>
  );
}
