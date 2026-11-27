"use client";

import { useLocale, useTranslations } from "next-intl";
import { CalendarRange } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatReportRange } from "../period";
import type { ReportLanguage, ReportPeriodKey } from "../types";

const PERIODS: ReportPeriodKey[] = [
  "today",
  "this_week",
  "this_month",
  "this_year",
  "custom",
];

type ReportPeriodBarProps = {
  period: ReportPeriodKey;
  onPeriodChange: (period: ReportPeriodKey) => void;
  from: string;
  to: string;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  rangeFrom: string;
  rangeTo: string;
  csvLang: ReportLanguage;
  onCsvLangChange: (value: ReportLanguage) => void;
};

export function ReportPeriodBar({
  period,
  onPeriodChange,
  from,
  to,
  onFromChange,
  onToChange,
  rangeFrom,
  rangeTo,
  csvLang,
  onCsvLangChange,
}: ReportPeriodBarProps) {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const displayLocale: ReportLanguage = locale === "my" ? "my" : "en";

  return (
    <div className="space-y-3 rounded-lg border p-3 sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {PERIODS.map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={period === value ? "default" : "outline"}
              onClick={() => onPeriodChange(value)}
            >
              {t(`periods.${value}`)}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{t("csvLanguage")}</p>
            <Select
              value={csvLang}
              onValueChange={(value) =>
                onCsvLangChange(value as ReportLanguage)
              }
            >
              <SelectTrigger
                aria-label={t("csvLanguage")}
                className="w-36"
                size="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">{t("languages.en")}</SelectItem>
                <SelectItem value="my">{t("languages.my")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {period === "custom" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-md">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{tCommon("from")}</p>
            <Input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => onFromChange(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{tCommon("to")}</p>
            <Input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => onToChange(event.target.value)}
            />
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <CalendarRange className="size-4 shrink-0" aria-hidden="true" />
          <span>{formatReportRange(rangeFrom, rangeTo, displayLocale)}</span>
        </p>
        <p className="max-w-2xl text-xs text-muted-foreground">
          {t("dateBasisNote")}
        </p>
      </div>
    </div>
  );
}
