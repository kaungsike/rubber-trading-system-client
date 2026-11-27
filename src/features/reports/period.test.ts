import { describe, expect, it } from "vitest";

import {
  defaultGroupByForRange,
  formatReportRange,
  inclusiveDays,
  parseReportPeriod,
  resolveReportRange,
} from "./period";

describe("resolveReportRange", () => {
  it("uses the Yangon calendar day for today", () => {
    expect(
      resolveReportRange("today", undefined, undefined, new Date("2026-03-01T10:00:00Z")),
    ).toEqual({ from: "2026-03-01", to: "2026-03-01" });
  });

  it("rolls over to the next Yangon day after 17:30 UTC", () => {
    expect(
      resolveReportRange("today", undefined, undefined, new Date("2026-02-28T18:00:00Z")),
    ).toEqual({ from: "2026-03-01", to: "2026-03-01" });
  });

  it("resolves a Monday-to-Sunday week", () => {
    // Wednesday 4 March 2026 in Yangon.
    expect(
      resolveReportRange(
        "this_week",
        undefined,
        undefined,
        new Date("2026-03-04T03:00:00Z"),
      ),
    ).toEqual({ from: "2026-03-02", to: "2026-03-08" });
  });

  it("keeps Sunday in the week that started on Monday", () => {
    expect(
      resolveReportRange(
        "this_week",
        undefined,
        undefined,
        new Date("2026-03-08T03:00:00Z"),
      ),
    ).toEqual({ from: "2026-03-02", to: "2026-03-08" });
  });

  it("uses calendar month edges", () => {
    expect(
      resolveReportRange(
        "this_month",
        undefined,
        undefined,
        new Date("2026-02-15T03:00:00Z"),
      ),
    ).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });

  it("handles a leap-year February", () => {
    expect(
      resolveReportRange(
        "this_month",
        undefined,
        undefined,
        new Date("2028-02-15T03:00:00Z"),
      ),
    ).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("uses calendar year edges", () => {
    expect(
      resolveReportRange(
        "this_year",
        undefined,
        undefined,
        new Date("2026-07-04T03:00:00Z"),
      ),
    ).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  it("accepts a valid custom range", () => {
    expect(
      resolveReportRange("custom", "2026-01-05", "2026-01-20"),
    ).toEqual({ from: "2026-01-05", to: "2026-01-20" });
  });

  it("falls back to the current month for an invalid custom range", () => {
    expect(
      resolveReportRange(
        "custom",
        "2026-02-20",
        "2026-02-10",
        new Date("2026-04-15T03:00:00Z"),
      ),
    ).toEqual({ from: "2026-04-01", to: "2026-04-30" });
  });
});

describe("inclusiveDays", () => {
  it("counts both end dates", () => {
    expect(inclusiveDays("2026-03-01", "2026-03-01")).toBe(1);
    expect(inclusiveDays("2026-03-01", "2026-03-31")).toBe(31);
  });

  it("returns zero for an invalid or reversed range", () => {
    expect(inclusiveDays("2026-03-10", "2026-03-01")).toBe(0);
    expect(inclusiveDays("nope", "2026-03-01")).toBe(0);
  });
});

describe("defaultGroupByForRange", () => {
  it("uses month buckets for the whole year", () => {
    expect(defaultGroupByForRange("this_year", "2026-01-01", "2026-12-31")).toBe(
      "month",
    );
  });

  it("uses day buckets for a short custom range", () => {
    expect(defaultGroupByForRange("custom", "2026-03-01", "2026-03-31")).toBe(
      "day",
    );
  });

  it("switches to month buckets for ranges longer than 62 days", () => {
    expect(defaultGroupByForRange("custom", "2026-01-01", "2026-03-04")).toBe(
      "month",
    );
    expect(defaultGroupByForRange("custom", "2026-01-01", "2026-03-03")).toBe(
      "day",
    );
  });
});

describe("parseReportPeriod", () => {
  it("defaults to this month", () => {
    const parsed = parseReportPeriod(new URLSearchParams());

    expect(parsed.period).toBe("this_month");
    expect(parsed.from).toMatch(/^\d{4}-\d{2}-01$/);
  });

  it("keeps a valid custom range", () => {
    const parsed = parseReportPeriod(
      new URLSearchParams("period=custom&from=2026-01-02&to=2026-01-09"),
    );

    expect(parsed).toEqual({
      period: "custom",
      from: "2026-01-02",
      to: "2026-01-09",
    });
  });

  it("ignores an invalid custom range", () => {
    const parsed = parseReportPeriod(
      new URLSearchParams("period=custom&from=2026-01-09&to=2026-01-02"),
    );

    expect(parsed.period).toBe("custom");
    expect(parsed.from).not.toBe("2026-01-09");
  });

  it("ignores an unknown period", () => {
    const parsed = parseReportPeriod(new URLSearchParams("period=last_year"));

    expect(parsed.period).toBe("this_month");
  });
});

describe("formatReportRange", () => {
  it("formats a single day once", () => {
    expect(formatReportRange("2026-03-01", "2026-03-01", "en")).toBe(
      "01 Mar 2026",
    );
  });

  it("formats a range with an en dash", () => {
    expect(formatReportRange("2026-03-01", "2026-03-08", "en")).toContain("–");
  });
});
