import {
  parseMoneyInput,
  roundHalfUp,
  sumLineTotals,
  sumWeights,
  weightToHundredths,
} from "@/lib/money";

/**
 * Accepts camelCase draft lines, snake_case API lines, or a minimal line with
 * optional pre-rounded API totals. All money stays in whole kyats.
 */
export type SaleProfitLine = {
  weightOutLb?: string;
  weightSoldLb?: string;
  sellPricePerLb?: number | string;
  costPricePerLb?: number | string;
  lineRevenue?: number | null;
  lineCost?: number | null;
  weight_out_lb?: string;
  weight_sold_lb?: string;
  sell_price_per_lb?: number | string;
  cost_price_per_lb?: number | string;
  line_revenue?: number | null;
  line_cost?: number | null;
};

export type SaleLineTotals = {
  lineRevenue: number;
  lineCost: number;
  grossProfit: number;
  line_revenue: number;
  line_cost: number;
  gross_profit: number;
};

export type SaleComputedTotals = {
  totalWeightOutLb: string;
  totalWeightSoldLb: string;
  totalShrinkageLb: string;
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  linkedCosts: number;
  linkedCostsTotal: number;
  netProfit: number;
  total_weight_out_lb: string;
  total_weight_sold_lb: string;
  total_shrinkage_lb: string;
  total_revenue: number;
  total_cost: number;
  gross_profit: number;
  linked_costs_total: number;
  net_profit: number;
};

function firstDefined<T>(...values: Array<T | null | undefined>): T | undefined {
  for (const value of values) {
    if (value !== undefined && value !== null) {
      return value;
    }
  }

  return undefined;
}

function normalisePrice(value: number | string | null | undefined): number {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  if (typeof value === "string") {
    return parseMoneyInput(value) ?? 0;
  }

  return 0;
}

function normaliseProvidedAmount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.trunc(value)
    : null;
}

function formatWeight(hundredths: number): string {
  const safe = Math.max(0, Math.trunc(hundredths));

  return `${Math.trunc(safe / 100)}.${String(safe % 100).padStart(2, "0")}`;
}

/** Revenue and cost for one line, rounded half up to whole kyats. */
export function computeSaleLineTotals(line: SaleProfitLine): SaleLineTotals {
  const weightOutLb =
    firstDefined(line.weightOutLb, line.weight_out_lb) ?? "0.00";
  const weightSoldLb =
    firstDefined(line.weightSoldLb, line.weight_sold_lb) ?? "0.00";
  const sellPricePerLb = normalisePrice(
    firstDefined(line.sellPricePerLb, line.sell_price_per_lb),
  );
  const costPricePerLb = normalisePrice(
    firstDefined(line.costPricePerLb, line.cost_price_per_lb),
  );

  const lineRevenue =
    normaliseProvidedAmount(firstDefined(line.lineRevenue, line.line_revenue)) ??
    roundHalfUp(weightSoldLb, sellPricePerLb);
  const lineCost =
    normaliseProvidedAmount(firstDefined(line.lineCost, line.line_cost)) ??
    roundHalfUp(weightOutLb, costPricePerLb);
  const grossProfit = lineRevenue - lineCost;

  return {
    lineRevenue,
    lineCost,
    grossProfit,
    line_revenue: lineRevenue,
    line_cost: lineCost,
    gross_profit: grossProfit,
  };
}

/** Sum already-rounded lines; linked costs reduce gross profit to net profit. */
export function computeSaleTotals(
  lines: readonly SaleProfitLine[],
  linkedCosts = 0,
): SaleComputedTotals {
  const lineTotals = lines.map((line) => computeSaleLineTotals(line));
  const weights = lines.map((line) => ({
    out: firstDefined(line.weightOutLb, line.weight_out_lb) ?? "0.00",
    sold: firstDefined(line.weightSoldLb, line.weight_sold_lb) ?? "0.00",
  }));
  const totalWeightOutLb = sumWeights(weights.map((line) => line.out));
  const totalWeightSoldLb = sumWeights(weights.map((line) => line.sold));
  const totalShrinkageLb = formatWeight(
    weights.reduce(
      (sum, line) =>
        sum +
        Math.max(
          0,
          weightToHundredths(line.out) - weightToHundredths(line.sold),
        ),
      0,
    ),
  );
  const totalRevenue = sumLineTotals(
    lineTotals.map((line) => line.lineRevenue),
  );
  const totalCost = sumLineTotals(lineTotals.map((line) => line.lineCost));
  const grossProfit = totalRevenue - totalCost;
  const linkedCostsTotal =
    Number.isFinite(linkedCosts) === true ? Math.trunc(linkedCosts) : 0;
  const netProfit = grossProfit - linkedCostsTotal;

  return {
    totalWeightOutLb,
    totalWeightSoldLb,
    totalShrinkageLb,
    totalRevenue,
    totalCost,
    grossProfit,
    linkedCosts: linkedCostsTotal,
    linkedCostsTotal,
    netProfit,
    total_weight_out_lb: totalWeightOutLb,
    total_weight_sold_lb: totalWeightSoldLb,
    total_shrinkage_lb: totalShrinkageLb,
    total_revenue: totalRevenue,
    total_cost: totalCost,
    gross_profit: grossProfit,
    linked_costs_total: linkedCostsTotal,
    net_profit: netProfit,
  };
}
