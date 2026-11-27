import { z } from "zod";

import { parseMoneyInput } from "@/lib/money";
import {
  datePattern,
  expenseCategoryValue,
  expenseSchema,
  moneySchema,
  paymentMethodValue,
  paymentSchema,
  weightSchema,
  type ExpenseFormValues,
  type PaymentFormValues,
  type ValidationMessages,
} from "@/lib/document-schemas";

export {
  expenseCategoryValue,
  expenseSchema,
  paymentMethodValue,
  paymentSchema,
  type ExpenseFormValues,
  type PaymentFormValues,
  type ValidationMessages,
};

export function purchaseFormSchema(messages: ValidationMessages) {
  return z.object({
    sellerId: z.number({ error: messages.required }).int().positive(messages.required),
    purchaseDate: z.string().regex(datePattern, messages.required),
    note: z.string().max(2000),
    items: z
      .array(
        z.object({
          rubberTypeId: z
            .number({ error: messages.required })
            .int()
            .positive(messages.required),
          weightInLb: weightSchema(messages),
          pricePerLb: moneySchema(messages),
        }),
      )
      .min(1, messages.required)
      .max(50, messages.maxItems),
    initialPayment: z
      .object({
        enabled: z.boolean(),
        amount: z.string(),
        method: z.enum(["cash", "bank_transfer", "other"]),
        reference: z.string(),
        note: z.string().max(2000),
      })
      .superRefine((value, context) => {
        if (!value.enabled) {
          return;
        }

        const parsed = parseMoneyInput(value.amount);

        if (parsed === null || parsed <= 0) {
          context.addIssue({
            code: "custom",
            path: ["amount"],
            message: parsed === 0 ? messages.positive : messages.invalidMoney,
          });
        }

        if (value.method === "bank_transfer" && value.reference.trim() === "") {
          context.addIssue({
            code: "custom",
            path: ["reference"],
            message: messages.referenceRequired,
          });
        }
      }),
    costs: z
      .array(
        z
          .object({
            category: z.enum(["transport", "labor", "loading", "other"]),
            amount: z.string(),
            note: z.string().max(2000),
          })
          .superRefine((value, context) => {
            const amount = parseMoneyInput(value.amount);

            if (amount === null || amount <= 0) {
              context.addIssue({
                code: "custom",
                path: ["amount"],
                message: amount === 0 ? messages.positive : messages.invalidMoney,
              });
            }

            if (value.category === "other" && value.note.trim().length < 3) {
              context.addIssue({
                code: "custom",
                path: ["note"],
                message: messages.noteRequired,
              });
            }
          }),
      ),
  });
}

export type PurchaseFormValues = z.infer<
  ReturnType<typeof purchaseFormSchema>
>;
