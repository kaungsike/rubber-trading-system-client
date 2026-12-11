import { describe, expect, it } from "vitest";

import { formatLongDate } from "./format";

describe("formatLongDate", () => {
  it("formats English dates with an ordinal suffix", () => {
    expect(formatLongDate(new Date(2026, 11, 11), "en")).toBe(
      "11th December 2026",
    );
  });

  it("formats Myanmar dates without an English ordinal suffix", () => {
    const result = formatLongDate(new Date(2026, 11, 11), "my");

    expect(result).not.toContain("11th");
    expect(result).not.toContain("December");
    expect(result).toContain("ဒီဇင်ဘာ");
    expect(result).toContain("2026");
  });

  it("returns an em dash for an invalid date", () => {
    expect(formatLongDate("not-a-date", "en")).toBe("—");
    expect(formatLongDate("not-a-date", "my")).toBe("—");
  });
});
