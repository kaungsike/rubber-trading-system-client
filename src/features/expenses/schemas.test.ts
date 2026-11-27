import { describe, expect, it } from "vitest";

import { expenseFormSchema, type ExpenseFormValues } from "./schemas";

const messages = {
  required: "Date required",
  invalidMoney: "Invalid amount",
  positive: "Amount must be positive",
  noteRequired: "Note required",
};

function values(overrides: Partial<ExpenseFormValues> = {}): ExpenseFormValues {
  return {
    expenseDate: "2026-11-27",
    category: "transport",
    amount: "2,000",
    note: "",
    link: null,
    ...overrides,
  };
}

describe("expenseFormSchema", () => {
  it("accepts a general expense without a note", () => {
    expect(
      expenseFormSchema(messages).safeParse(values({ amount: "1,500" })).success,
    ).toBe(true);
  });

  it("requires at least three note characters for the other category", () => {
    const schema = expenseFormSchema(messages);

    expect(
      schema.safeParse(values({ category: "other", note: "ab" })).success,
    ).toBe(false);

    expect(
      schema.safeParse(values({ category: "other", note: "abc" })).success,
    ).toBe(true);
  });

  it("reports the missing note on the note field", () => {
    const result = expenseFormSchema(messages).safeParse(
      values({ category: "other" }),
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(
        result.error.issues.some(
          (issue) =>
            issue.path[0] === "note" && issue.message === messages.noteRequired,
        ),
      ).toBe(true);
    }
  });
});
