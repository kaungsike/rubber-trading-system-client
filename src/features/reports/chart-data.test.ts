import { describe, expect, it } from "vitest";

import {
  hasProfitChartData,
  hasRubberTypeChartData,
  mapExpenseCategoryChart,
  mapProfitSeries,
  mapRubberTypeChart,
  rubberTypeName,
  type RubberTypeNameSource,
} from "./chart-data";
import type {
  ExpenseCategoryRow,
  ProfitSeriesRow,
  RubberTypeReportRow,
} from "./types";

function seriesRow(overrides: Partial<ProfitSeriesRow> = {}): ProfitSeriesRow {
  return {
    bucket: "2026-03-01",
    revenue: 0,
    cogs: 0,
    gross_profit: 0,
    expenses: 0,
    net_profit: 0,
    gross_margin: "0.00",
    net_margin: "0.00",
    sales_count: 0,
    weight_sold_lb: "0.00",
    shrinkage_lb: "0.00",
    ...overrides,
  };
}

describe("mapProfitSeries", () => {
  it("maps snake_case API rows to chart fields", () => {
    const [point] = mapProfitSeries(
      [
        seriesRow({
          revenue: 22500,
          cogs: 22500,
          gross_profit: 0,
          expenses: 2000,
          net_profit: -2000,
          sales_count: 1,
        }),
      ],
      "day",
      "en",
    );

    expect(point).toMatchObject({
      bucket: "2026-03-01",
      label: "01 Mar 2026",
      revenue: 22500,
      cogs: 22500,
      grossProfit: 0,
      expenses: 2000,
      netProfit: -2000,
      hasData: true,
    });
  });

  it("marks an all-zero bucket as having no data", () => {
    const [point] = mapProfitSeries([seriesRow()], "day");

    expect(point.hasData).toBe(false);
  });

  it("formats month buckets without the day", () => {
    const [point] = mapProfitSeries(
      [seriesRow({ bucket: "2026-03-01" })],
      "month",
      "en",
    );

    expect(point.label).toBe("Mar 2026");
  });
});

describe("hasProfitChartData", () => {
  it("is false for empty or all-zero series", () => {
    expect(hasProfitChartData([])).toBe(false);
    expect(hasProfitChartData(mapProfitSeries([seriesRow()], "day"))).toBe(false);
  });

  it("is true when any bucket has activity", () => {
    expect(
      hasProfitChartData(
        mapProfitSeries([seriesRow({ sales_count: 1 })], "day"),
      ),
    ).toBe(true);
  });
});

describe("mapExpenseCategoryChart", () => {
  it("prefers translated labels and keeps the amount", () => {
    const rows: ExpenseCategoryRow[] = [
      {
        category: "transport",
        category_label: "Transport",
        count: 2,
        amount: 3000,
      },
    ];

    expect(
      mapExpenseCategoryChart(rows, { transport: "သယ်ယူခ" }),
    ).toEqual([
      {
        category: "transport",
        label: "သယ်ယူခ",
        amount: 3000,
        count: 2,
      },
    ]);
  });

  it("falls back to the API label", () => {
    const [point] = mapExpenseCategoryChart(
      [
        {
          category: "other",
          category_label: "Other",
          count: 1,
          amount: 500,
        },
      ],
      {},
    );

    expect(point.label).toBe("Other");
  });
});

describe("rubberTypeName", () => {
  const item: RubberTypeNameSource = {
    rubber_type_id: 9,
    rubber_type: {
      id: 9,
      code: "RSS1",
      name_en: "RSS 1",
      name_my: "အာရ်အက်စ်အက်စ် ၁",
    },
  };

  it("uses the English name in English", () => {
    expect(rubberTypeName(item, "en")).toBe("RSS 1");
  });

  it("uses the Myanmar name in Myanmar", () => {
    expect(rubberTypeName(item, "my")).toBe("အာရ်အက်စ်အက်စ် ၁");
  });

  it("falls back to the id when the type is missing", () => {
    expect(
      rubberTypeName({ rubber_type: null, rubber_type_id: 42 }, "en"),
    ).toBe("#42");
  });
});

describe("mapRubberTypeChart", () => {
  function row(overrides: Partial<RubberTypeReportRow> = {}): RubberTypeReportRow {
    return {
      rubber_type_id: 1,
      rubber_type: {
        id: 1,
        code: "RSS1",
        name_en: "RSS 1",
        name_my: "အာရ်အက်စ်အက်စ် ၁",
      },
      bought_lb: "5.00",
      sold_lb: "4.50",
      weight_out_lb: "5.00",
      shrinkage_lb: "0.50",
      shrinkage_value: 2250,
      average_buy_price_per_lb: "4500",
      average_sell_price_per_lb: "5000",
      revenue: 22500,
      cogs: 22500,
      gross_profit: 0,
      ...overrides,
    };
  }

  it("maps rows to chart points with localized labels and gross profit", () => {
    const points = mapRubberTypeChart(
      [row({ rubber_type_id: 3, gross_profit: -2000 })],
      "en",
    );

    expect(points).toEqual([
      { id: 3, label: "RSS 1", grossProfit: -2000 },
    ]);
  });

  it("uses the Myanmar label in Myanmar", () => {
    const [point] = mapRubberTypeChart([row()], "my");

    expect(point.label).toBe("အာရ်အက်စ်အက်စ် ၁");
  });

  it("falls back to the id when the type is missing", () => {
    const [point] = mapRubberTypeChart(
      [row({ rubber_type: null, rubber_type_id: 42 })],
      "en",
    );

    expect(point.label).toBe("#42");
  });
});

describe("hasRubberTypeChartData", () => {
  it("is false for an empty list or all zero gross profit", () => {
    expect(hasRubberTypeChartData([])).toBe(false);
    expect(
      hasRubberTypeChartData([{ id: 1, label: "RSS 1", grossProfit: 0 }]),
    ).toBe(false);
  });

  it("is true when any type has a non-zero gross profit", () => {
    expect(
      hasRubberTypeChartData([
        { id: 1, label: "RSS 1", grossProfit: 0 },
        { id: 2, label: "RSS 3", grossProfit: -2000 },
      ]),
    ).toBe(true);
  });
});
