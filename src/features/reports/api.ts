import type { AxiosResponse } from "axios";

import { api } from "@/lib/api";

import type {
  BalancesReport,
  DashboardReport,
  ExpensesReport,
  LossMakingSalesReport,
  ProfitReport,
  PurchasesReport,
  ReportParams,
  RubberTypeReport,
  SalesReport,
  StockReport,
  UserReport,
} from "./types";

type QueryValue = string | number | boolean | undefined;

function toQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === "") {
      return;
    }

    search.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  });

  const query = search.toString();

  return query ? `?${query}` : "";
}

export function reportQuery(params: ReportParams): string {
  return toQuery({
    period: params.period,
    from: params.period === "custom" ? params.from : undefined,
    to: params.period === "custom" ? params.to : undefined,
    group_by: params.group_by,
    show_all: params.show_all,
    lang: params.lang,
  });
}

export type CsvReportKey =
  | "profit"
  | "sales"
  | "purchases"
  | "stock"
  | "balances"
  | "expenses"
  | "rubberTypes"
  | "staff"
  | "lossMaking"
  | "dashboard";

export const REPORT_PATHS: Record<CsvReportKey, string> = {
  profit: "/reports/profit",
  sales: "/reports/sales",
  purchases: "/reports/purchases",
  stock: "/reports/stock",
  balances: "/reports/balances",
  expenses: "/reports/expenses",
  rubberTypes: "/reports/by-rubber-type",
  staff: "/reports/by-user",
  lossMaking: "/reports/loss-making-sales",
  dashboard: "/reports/dashboard",
};

export type CsvDownload = {
  blob: Blob;
  filename: string;
};

function filenameFromHeader(header: unknown): string | null {
  if (typeof header !== "string") {
    return null;
  }

  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header);

  return match ? decodeURIComponent(match[1]) : null;
}

export const reportsApi = {
  profit: (params: ReportParams) =>
    api.get<ProfitReport>(`${REPORT_PATHS.profit}${reportQuery(params)}`),
  sales: (params: ReportParams) =>
    api.get<SalesReport>(`${REPORT_PATHS.sales}${reportQuery(params)}`),
  purchases: (params: ReportParams) =>
    api.get<PurchasesReport>(`${REPORT_PATHS.purchases}${reportQuery(params)}`),
  stock: (params: ReportParams) =>
    api.get<StockReport>(`${REPORT_PATHS.stock}${reportQuery(params)}`),
  balances: (params: ReportParams) =>
    api.get<BalancesReport>(`${REPORT_PATHS.balances}${reportQuery(params)}`),
  expenses: (params: ReportParams) =>
    api.get<ExpensesReport>(`${REPORT_PATHS.expenses}${reportQuery(params)}`),
  rubberTypes: (params: ReportParams) =>
    api.get<RubberTypeReport>(
      `${REPORT_PATHS.rubberTypes}${reportQuery(params)}`,
    ),
  staff: (params: ReportParams) =>
    api.get<UserReport>(`${REPORT_PATHS.staff}${reportQuery(params)}`),
  lossMaking: (params: ReportParams) =>
    api.get<LossMakingSalesReport>(
      `${REPORT_PATHS.lossMaking}${reportQuery(params)}`,
    ),
  dashboard: () =>
    api.get<DashboardReport>(`${REPORT_PATHS.dashboard}`),
  downloadCsv: async (
    report: CsvReportKey,
    params: ReportParams,
    fallbackName: string,
  ): Promise<CsvDownload> => {
    const query = new URLSearchParams(reportQuery(params).replace(/^\?/, ""));

    query.set("format", "csv");

    const response: AxiosResponse<Blob> = await api.get<Blob>(
      `${REPORT_PATHS[report]}?${query.toString()}`,
      { responseType: "blob" },
    );

    return {
      blob: response.data,
      filename:
        filenameFromHeader(response.headers["content-disposition"]) ??
        fallbackName,
    };
  },
};
