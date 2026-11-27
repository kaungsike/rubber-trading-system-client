"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  defaultGroupByForRange,
  parseReportPeriod,
  resolveReportRange,
} from "../period";
import type {
  ReportGroupBy,
  ReportLanguage,
  ReportParams,
  ReportTabKey,
} from "../types";
import { BalancesTab } from "./balances-tab";
import { ExpensesTab } from "./expenses-tab";
import { LossMakingTab } from "./loss-making-tab";
import { PurchasesTab } from "./purchases-tab";
import { ReportPeriodBar } from "./report-period-bar";
import { RubberTypesTab } from "./rubber-types-tab";
import { SalesTab } from "./sales-tab";
import { StaffTab } from "./staff-tab";
import { StockTab } from "./stock-tab";
import { SummaryTab } from "./summary-tab";

type ChartGrouping = Extract<ReportGroupBy, "day" | "week" | "month" | "year">;

const TAB_PARAM: Record<string, ReportTabKey> = {
  profit: "profit",
  sales: "sales",
  purchases: "purchases",
  stock: "stock",
  balances: "balances",
  expenses: "expenses",
  rubberTypes: "rubberTypes",
  staff: "staff",
  lossMaking: "lossMaking",
};

const TAB_SLUG: Record<ReportTabKey, string> = {
  profit: "profit",
  sales: "sales",
  purchases: "purchases",
  stock: "stock",
  balances: "balances",
  expenses: "expenses",
  rubberTypes: "rubberTypes",
  staff: "staff",
  lossMaking: "lossMaking",
};

const BASE_TABS: ReportTabKey[] = [
  "profit",
  "sales",
  "purchases",
  "stock",
  "balances",
  "expenses",
];

const RUBBER_TYPE_TAB: ReportTabKey = "rubberTypes";
const STAFF_TAB: ReportTabKey = "staff";
const LOSS_MAKING_TAB: ReportTabKey = "lossMaking";

export function ReportsScreen() {
  const t = useTranslations("reports");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const reportLocale: ReportLanguage = locale === "my" ? "my" : "en";

  const parsed = parseReportPeriod(searchParams);
  const period = parsed.period;
  const from = parsed.from;
  const to = parsed.to;

  const tabParam = searchParams.get("tab") ?? "profit";
  const tab = TAB_PARAM[tabParam] ?? "profit";

  const [csvLang, setCsvLang] = useState<ReportLanguage>(reportLocale);
  const rangeKey = `${period}|${from}|${to}`;
  const [groupOverride, setGroupOverride] = useState<{
    key: string;
    value: ChartGrouping;
  } | null>(null);
  const groupBy: ChartGrouping =
    groupOverride && groupOverride.key === rangeKey
      ? groupOverride.value
      : defaultGroupByForRange(period, from, to);

  function setGroupBy(value: ChartGrouping) {
    setGroupOverride({ key: rangeKey, value });
  }

  function updateParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());

    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });

    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, {
      scroll: false,
    });
  }

  function handlePeriodChange(value: typeof period) {
    if (value === "custom") {
      const range = resolveReportRange("custom", from, to);
      updateParams({
        period: value,
        from: range.from,
        to: range.to,
      });
      return;
    }

    updateParams({ period: value, from: null, to: null });
  }

  const range = useMemo(
    () => resolveReportRange(period, from, to),
    [from, period, to],
  );

  const tabs: ReportTabKey[] = [
    ...BASE_TABS,
    RUBBER_TYPE_TAB,
    STAFF_TAB,
    LOSS_MAKING_TAB,
  ];

  const periodParams: ReportParams = useMemo(
    () =>
      period === "custom"
        ? { period, from, to }
        : { period },
    [from, period, to],
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />

      <ReportPeriodBar
        period={period}
        onPeriodChange={handlePeriodChange}
        from={from}
        to={to}
        onFromChange={(value) =>
          updateParams({
            from: value,
            to: value > to ? value : to,
            period: "custom",
          })
        }
        onToChange={(value) =>
          updateParams({
            from: value < from ? value : from,
            to: value,
            period: "custom",
          })
        }
        rangeFrom={range.from}
        rangeTo={range.to}
        csvLang={csvLang}
        onCsvLangChange={setCsvLang}
      />

      <Tabs
        value={tab}
        onValueChange={(value) =>
          updateParams({ tab: TAB_SLUG[(value as ReportTabKey) ?? "profit"] })
        }
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          {tabs.map((value) => (
            <TabsTrigger key={value} value={value} className="text-xs sm:text-sm">
              {t(`tabs.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="profit" className="pt-4">
          <SummaryTab
            periodParams={periodParams}
            groupBy={groupBy}
            onGroupByChange={setGroupBy}
            locale={reportLocale}
            csvLang={csvLang}
          />
        </TabsContent>

        <TabsContent value="sales" className="pt-4">
          <SalesTab periodParams={periodParams} csvLang={csvLang} />
        </TabsContent>

        <TabsContent value="purchases" className="pt-4">
          <PurchasesTab periodParams={periodParams} csvLang={csvLang} />
        </TabsContent>

        <TabsContent value="stock" className="pt-4">
          <StockTab
            periodParams={periodParams}
            csvLang={csvLang}
            locale={reportLocale}
          />
        </TabsContent>

        <TabsContent value="balances" className="pt-4">
          <BalancesTab periodParams={periodParams} csvLang={csvLang} />
        </TabsContent>

        <TabsContent value="expenses" className="pt-4">
          <ExpensesTab periodParams={periodParams} csvLang={csvLang} />
        </TabsContent>

        <TabsContent value="rubberTypes" className="pt-4">
          <RubberTypesTab
            periodParams={periodParams}
            csvLang={csvLang}
            locale={reportLocale}
          />
        </TabsContent>

        <TabsContent value="staff" className="pt-4">
          <StaffTab periodParams={periodParams} csvLang={csvLang} />
        </TabsContent>

        <TabsContent value="lossMaking" className="pt-4">
          <LossMakingTab periodParams={periodParams} csvLang={csvLang} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
