"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatKyats } from "@/lib/format";

import type {
  ExpenseCategoryChartPoint,
  ProfitChartPoint,
  RubberTypeChartPoint,
} from "../chart-data";

const AXIS_TICK = { fontSize: 10 } as const;
const CHART_HEIGHT = 280;

function compactKyats(value: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

type ChartLabels = {
  revenue: string;
  expenses: string;
  netProfit: string;
  grossProfit: string;
  amount: string;
  ks: string;
  noData: string;
  category: string;
};

export function ProfitTrendChart({
  points,
  labels,
}: {
  points: ProfitChartPoint[];
  labels: ChartLabels;
}) {
  if (points.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {labels.noData}
      </p>
    );
  }

  return (
    <figure
      className="w-full"
      aria-label={`${labels.revenue}, ${labels.expenses}, ${labels.netProfit} (${labels.ks})`}
    >
      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={points}
            margin={{ top: 8, right: 8, bottom: 4, left: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={AXIS_TICK}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              tick={AXIS_TICK}
              width={52}
              tickFormatter={compactKyats}
              label={{
                value: labels.ks,
                angle: -90,
                position: "insideLeft",
                style: { fontSize: 10 },
              }}
            />
            <Tooltip
              formatter={(value) => formatKyats(Number(value))}
              labelStyle={{ fontSize: 12 }}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <ReferenceLine y={0} stroke="var(--border)" />
            <Bar
              dataKey="revenue"
              name={labels.revenue}
              fill="var(--chart-2)"
              radius={[2, 2, 0, 0]}
            />
            <Bar
              dataKey="expenses"
              name={labels.expenses}
              fill="var(--chart-4)"
              radius={[2, 2, 0, 0]}
            />
            <Line
              type="monotone"
              dataKey="netProfit"
              name={labels.netProfit}
              stroke="var(--chart-3)"
              strokeWidth={2}
              dot={{ r: 2 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        {points
          .map(
            (point) =>
              `${point.label}: ${labels.revenue} ${formatKyats(point.revenue)}, ${labels.expenses} ${formatKyats(point.expenses)}, ${labels.netProfit} ${formatKyats(point.netProfit)}`,
          )
          .join(". ")}
      </figcaption>
    </figure>
  );
}

export function ExpenseCategoryChart({
  points,
  labels,
}: {
  points: ExpenseCategoryChartPoint[];
  labels: ChartLabels;
}) {
  const hasData = points.some((point) => point.amount > 0);

  if (!hasData) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {labels.noData}
      </p>
    );
  }

  return (
    <figure className="w-full" aria-label={labels.expenses}>
      <div style={{ height: Math.max(CHART_HEIGHT, points.length * 56) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={points}
            layout="vertical"
            margin={{ top: 8, right: 64, bottom: 4, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              tick={AXIS_TICK}
              tickFormatter={compactKyats}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={92}
              tick={AXIS_TICK}
            />
            <Tooltip formatter={(value) => formatKyats(Number(value))} />
            <Bar
              dataKey="amount"
              name={labels.amount}
              fill="var(--chart-1)"
              radius={[0, 2, 2, 0]}
            >
              <LabelList
                dataKey="amount"
                position="right"
                formatter={(value: unknown) => compactKyats(Number(value))}
                style={{ fontSize: 10 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        {points
          .map(
            (point) =>
              `${point.label}: ${formatKyats(point.amount)} (${point.count})`,
          )
          .join(". ")}
      </figcaption>
    </figure>
  );
}

export function RubberTypeProfitChart({
  points,
  labels,
}: {
  points: RubberTypeChartPoint[];
  labels: ChartLabels;
}) {
  return (
    <figure
      className="w-full"
      aria-label={`${labels.grossProfit} (${labels.ks})`}
    >
      <div style={{ height: Math.max(CHART_HEIGHT, points.length * 56) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={points}
            layout="vertical"
            margin={{ top: 8, right: 64, bottom: 4, left: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              tick={AXIS_TICK}
              tickFormatter={compactKyats}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={92}
              tick={AXIS_TICK}
            />
            <Tooltip formatter={(value) => formatKyats(Number(value))} />
            <ReferenceLine x={0} stroke="var(--border)" />
            <Bar dataKey="grossProfit" name={labels.grossProfit} radius={[0, 2, 2, 0]}>
              {points.map((point) => (
                <Cell
                  key={point.id}
                  fill={
                    point.grossProfit < 0 ? "var(--destructive)" : "var(--chart-1)"
                  }
                />
              ))}
              <LabelList
                dataKey="grossProfit"
                position="right"
                formatter={(value: unknown) => compactKyats(Number(value))}
                style={{ fontSize: 10 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">
        {points
          .map((point) => `${point.label}: ${formatKyats(point.grossProfit)}`)
          .join(". ")}
      </figcaption>
    </figure>
  );
}

