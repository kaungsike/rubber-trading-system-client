import { describe, expect, it } from "vitest";

import { OLD_STOCK_THRESHOLD_DAYS } from "./types";

describe("stock helpers", () => {
  it("has correct old stock threshold constant", () => {
    expect(OLD_STOCK_THRESHOLD_DAYS).toBe(30);
  });

  it("old stock threshold is a positive integer", () => {
    expect(OLD_STOCK_THRESHOLD_DAYS).toBeGreaterThan(0);
    expect(Number.isInteger(OLD_STOCK_THRESHOLD_DAYS)).toBe(true);
  });
});