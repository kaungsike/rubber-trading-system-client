import type { ReportGroupBy, ReportPeriodKey } from "./types";

/** Report periods always resolve in the shop's Asia/Yangon timezone. */

const TIME_ZONE = "Asia/Yangon";

const ymdFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const REPORT_PERIODS: ReportPeriodKey[] = [
  "today",
  "this_week",
  "this_month",
  "this_year",
  "custom",
];

type DateParts = { year: number; month: number; day: number };

function partsInYangon(date: Date): DateParts {
  const parts = ymdFormatter.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
  };
}

function fromUtcDate(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export type ReportRange = { from: string; to: string };

export function isReportPeriodKey(value: string | null): value is ReportPeriodKey {
  return (
    value !== null &&
    (REPORT_PERIODS as string[]).includes(value)
  );
}

/** Resolve a period to inclusive Yangon dates. Weeks run Monday to Sunday. */
export function resolveReportRange(
  period: ReportPeriodKey,
  customFrom?: string,
  customTo?: string,
  now: Date = new Date(),
): ReportRange {
  const today = partsInYangon(now);
  const todayYmd = fromUtcDate(today.year, today.month, today.day);

  if (period === "today") {
    return { from: todayYmd, to: todayYmd };
  }

  if (period === "this_week") {
    const weekday = new Date(
      Date.UTC(today.year, today.month - 1, today.day),
    ).getUTCDay();
    const daysSinceMonday = (weekday + 6) % 7;
    const monday = new Date(
      Date.UTC(today.year, today.month - 1, today.day - daysSinceMonday),
    );
    const sunday = new Date(
      Date.UTC(today.year, today.month - 1, today.day - daysSinceMonday + 6),
    );

    return {
      from: monday.toISOString().slice(0, 10),
      to: sunday.toISOString().slice(0, 10),
    };
  }

  if (period === "this_year") {
    return {
      from: fromUtcDate(today.year, 1, 1),
      to: fromUtcDate(today.year, 12, 31),
    };
  }

  if (period === "custom") {
    if (isDateString(customFrom) && isDateString(customTo) && customFrom <= customTo) {
      return { from: customFrom, to: customTo };
    }

    return {
      from: fromUtcDate(today.year, today.month, 1),
      to: fromUtcDate(
        today.year,
        today.month,
        lastDayOfMonth(today.year, today.month),
      ),
    };
  }

  return {
    from: fromUtcDate(today.year, today.month, 1),
    to: fromUtcDate(
      today.year,
      today.month,
      lastDayOfMonth(today.year, today.month),
    ),
  };
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDateString(value: string | null | undefined): value is string {
  return typeof value === "string" && DATE_PATTERN.test(value);
}

/** Inclusive day span between two YYYY-MM-DD dates. */
export function inclusiveDays(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);

  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return 0;
  }

  return Math.round((end - start) / 86_400_000) + 1;
}

/** API default: month buckets for a year or any span longer than 62 days. */
export function defaultGroupByForRange(
  period: ReportPeriodKey,
  from: string,
  to: string,
): Extract<ReportGroupBy, "day" | "month"> {
  if (period === "this_year") {
    return "month";
  }

  return inclusiveDays(from, to) > 62 ? "month" : "day";
}

export function parseReportPeriod(
  searchParams: Pick<URLSearchParams, "get">,
): { period: ReportPeriodKey; from: string; to: string } {
  const rawPeriod = searchParams.get("period");
  const period = isReportPeriodKey(rawPeriod) ? rawPeriod : "this_month";
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (period === "custom" && isDateString(from) && isDateString(to) && from <= to) {
    return { period, from, to };
  }

  const range = resolveReportRange(period);

  return { period, from: range.from, to: range.to };
}

const dateLabelFormatters = new Map<string, Intl.DateTimeFormat>();

function dateLabelFormatter(locale: "en" | "my"): Intl.DateTimeFormat {
  const key = locale === "my" ? "my" : "en";
  const cached = dateLabelFormatters.get(key);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat(locale === "my" ? "my-MM" : "en-GB", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "2-digit",
  });

  dateLabelFormatters.set(key, formatter);

  return formatter;
}

/** Format a plain YYYY-MM-DD date without timezone drift. */
export function formatPlainDate(value: string, locale: "en" | "my" = "en"): string {
  if (!isDateString(value)) {
    return "—";
  }

  const date = new Date(`${value}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return dateLabelFormatter(locale).format(date);
}

export function formatReportRange(
  from: string,
  to: string,
  locale: "en" | "my" = "en",
): string {
  if (from === to) {
    return formatPlainDate(from, locale);
  }

  return `${formatPlainDate(from, locale)} – ${formatPlainDate(to, locale)}`;
}
