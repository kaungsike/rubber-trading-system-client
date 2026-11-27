import { z } from "zod";

import { parseMoneyInput } from "@/lib/money";

import type { VoucherLinkOption } from "./types";

export type ExpenseValidationMessages = {
  required: string;
  invalidMoney: string;
  positive: string;
  noteRequired: string;
};

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

const voucherLinkSchema = z.union([
  z.null(),
  z.object({
    kind: z.enum(["purchase", "sale"]),
    id: z.union([z.string(), z.number()]),
    voucher_no: z.string(),
    date: z.string(),
  }),
]);

export function expenseFormSchema(messages: ExpenseValidationMessages) {
  return z
    .object({
      expenseDate: z.string().regex(datePattern, messages.required),
      category: z.enum(["transport", "labor", "loading", "other"]),
      amount: z.string().superRefine((value, context) => {
        const amount = parseMoneyInput(value);

        if (amount === null) {
          context.addIssue({
            code: "custom",
            message: messages.invalidMoney,
          });
        } else if (amount <= 0) {
          context.addIssue({
            code: "custom",
            message: messages.positive,
          });
        }
      }),
      note: z.string().max(2000),
      link: voucherLinkSchema,
    })
    .superRefine((values, context) => {
      if (values.category === "other" && values.note.trim().length < 3) {
        context.addIssue({
          code: "custom",
          path: ["note"],
          message: messages.noteRequired,
        });
      }
    });
}

export type ExpenseFormValues = {
  expenseDate: string;
  category: "transport" | "labor" | "loading" | "other";
  amount: string;
  note: string;
  link: VoucherLinkOption | null;
};
