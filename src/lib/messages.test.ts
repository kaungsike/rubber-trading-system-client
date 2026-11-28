import { describe, expect, it } from "vitest";

import enMessages from "../../messages/en.json";
import myMessages from "../../messages/my.json";

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }

  return Object.entries(value as Record<string, unknown>).flatMap(
    ([key, nested]) =>
      flattenKeys(nested, prefix ? `${prefix}.${key}` : key),
  );
}

describe("message catalogues", () => {
  it("en and my have identical top-level key sets", () => {
    const enKeys = new Set(flattenKeys(enMessages));
    const myKeys = new Set(flattenKeys(myMessages));

    expect([...myKeys].sort()).toEqual([...enKeys].sort());
  });

  it("help namespace keys are identical between en and my", () => {
    const enHelp = new Set(
      flattenKeys((enMessages as { help?: unknown }).help),
    );
    const myHelp = new Set(
      flattenKeys((myMessages as { help?: unknown }).help),
    );

    expect([...myHelp].sort()).toEqual([...enHelp].sort());
  });

  it("help tooltip keys cover weight, shrinkage and profit", () => {
    const enHelp = (enMessages as { help?: unknown }).help as {
      tooltip?: Record<string, string>;
    };

    expect(enHelp.tooltip).toMatchObject({
      weightOut: expect.any(String),
      weightSold: expect.any(String),
      shrinkage: expect.any(String),
      grossProfit: expect.any(String),
      netProfit: expect.any(String),
    });
  });
});
