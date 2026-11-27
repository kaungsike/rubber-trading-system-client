import { formatPlainDate } from "./period";
import type {
  ExpenseCategoryRow,
  ProfitSeriesRow,
  ReportGroupBy,
  ReportRubberType,
  RubberTypeReportRow,
} from "./types";

export type ProfitChartPoint = {
  bucket: string;
  label: string;
  revenue: number;
  cogs: number;
  grossProfit: number;
  expenses: number;
  netProfit: number;
  hasData: boolean;
};

const monthFormatterCache = new Map<string, Intl.DateTimeFormat>();

function monthFormatter(locale: "en" | "my"): Intl.DateTimeFormat {
  const key = locale === "my" ? "my" : "en";
  const cached = monthFormatterCache.get(key);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.DateTimeFormat(locale === "my" ? "my-MM" : "en-GB", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
  });

  monthFormatterCache.set(key, formatter);

  return formatter;
}

export function formatBucketLabel(
  bucket: string,
  groupBy: ReportGroupBy,
  locale: "en" | "my" = "en",
): string {
  if (groupBy === "year") {
    return bucket.slice(0, 4);
  }

  const date = new Date(`${bucket}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) {
    return bucket;
  }

  if (groupBy === "month") {
    return monthFormatter(locale).format(date);
  }

  return formatPlainDate(bucket, locale);
}

export function mapProfitSeries(
  series: readonly ProfitSeriesRow[],
  groupBy: ReportGroupBy,
  locale: "en" | "my" = "en",
): ProfitChartPoint[] {
  return series.map((row) => ({
    bucket: row.bucket,
    label: formatBucketLabel(row.bucket, groupBy, locale),
    revenue: row.revenue,
    cogs: row.cogs,
    grossProfit: row.gross_profit,
    expenses: row.expenses,
    netProfit: row.net_profit,
    hasData:
      row.revenue !== 0 ||
      row.cogs !== 0 ||
      row.expenses !== 0 ||
      row.net_profit !== 0 ||
      row.sales_count > 0,
  }));
}

export function hasProfitChartData(points: readonly ProfitChartPoint[]): boolean {
  return points.some((point) => point.hasData);
}

export type ExpenseCategoryChartPoint = {
  category: string;
  label: string;
  amount: number;
  count: number;
};

export function mapExpenseCategoryChart(
  rows: readonly ExpenseCategoryRow[],
  labels: Record<string, string>,
): ExpenseCategoryChartPoint[] {
  return rows.map((row) => ({
    category: row.category,
    label: labels[row.category] ?? row.category_label,
    amount: row.amount,
    count: row.count,
  }));
}

export type RubberTypeNameSource = {
  rubber_type: ReportRubberType | null;
  rubber_type_id: number | string;
};

export function rubberTypeName(
  item: RubberTypeNameSource,
  locale: "en" | "my",
): string {
  const type = item.rubber_type;

  if (!type) {
    return `#${item.rubber_type_id}`;
  }

  const name =
    locale === "my"
      ? type.name_my || type.name_en || type.code
      : type.name_en || type.name_my || type.code;

  return name ?? `#${item.rubber_type_id}`;
}

export type RubberTypeChartPoint = {
  id: number;
  label: string;
  grossProfit: number;
};

export function mapRubberTypeChart(
  rows: readonly RubberTypeReportRow[],
  locale: "en" | "my" = "en",
): RubberTypeChartPoint[] {
  return rows.map((row) => ({
    id: row.rubber_type_id,
    label: rubberTypeName(
      {
        rubber_type: row.rubber_type,
        rubber_type_id: row.rubber_type_id,
      },
      locale,
    ),
    grossProfit: row.gross_profit,
  }));
}

export function hasRubberTypeChartData(
  points: readonly RubberTypeChartPoint[],
): boolean {
  return points.some((point) => point.grossProfit !== 0);
}
