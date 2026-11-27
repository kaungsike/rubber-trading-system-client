import { describe, expect, it } from "vitest";

import {
  parseMoneyInput,
  parseWeightInput,
  roundHalfUp,
  sumLineTotals,
  sumWeights,
} from "./money";

describe("parseMoneyInput", () => {
  it("accepts digits and separators and returns whole kyats", () => {
    expect(parseMoneyInput("1250")).toBe(1250);
    expect(parseMoneyInput("1,250")).toBe(1250);
    expect(parseMoneyInput("1 250")).toBe(1250);
    expect(parseMoneyInput("Ks 1,250")).toBe(1250);
  });

  it("rejects decimals, empty values, and negative amounts", () => {
    expect(parseMoneyInput("12.5")).toBeNull();
    expect(parseMoneyInput("")).toBeNull();
    expect(parseMoneyInput("-10")).toBeNull();
    expect(parseMoneyInput("abc")).toBeNull();
  });
});

describe("parseWeightInput", () => {
  it("accepts up to two decimals and returns a canonical string", () => {
    expect(parseWeightInput("4")).toBe("4.00");
    expect(parseWeightInput("4.5")).toBe("4.50");
    expect(parseWeightInput("4.51")).toBe("4.51");
    expect(parseWeightInput("1,234.5")).toBe("1234.50");
  });

  it("rejects more than two decimals, zero, and oversized weights", () => {
    expect(parseWeightInput("4.567")).toBeNull();
    expect(parseWeightInput("0")).toBeNull();
    expect(parseWeightInput("99999999.99")).toBe("99999999.99");
    expect(parseWeightInput("100000000")).toBeNull();
  });
});

describe("roundHalfUp", () => {
  it("matches the documented weight x price rule", () => {
    expect(roundHalfUp("5.00", 4500)).toBe(22500);
    expect(roundHalfUp("4.51", 4500)).toBe(20295);
    expect(roundHalfUp("1.25", 1000)).toBe(1250);
  });

  it("rounds exact halves up and everything else to the nearest kyat", () => {
    expect(roundHalfUp("0.01", 50)).toBe(1);
    expect(roundHalfUp("0.01", 149)).toBe(1);
    expect(roundHalfUp("0.01", 150)).toBe(2);
    expect(roundHalfUp("2.34", 1234)).toBe(2888);
  });
});

describe("totals", () => {
  it("sums already-rounded lines and two-decimal weights", () => {
    expect(sumLineTotals([22500, 20295])).toBe(42795);
    expect(sumWeights(["5.00", "4.51"])).toBe("9.51");
  });
});
