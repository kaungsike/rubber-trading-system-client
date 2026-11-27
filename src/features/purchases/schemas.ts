import { z } from "zod";

import { parseMoneyInput, parseWeightInput } from "@/lib/money";

import type { ExpenseCategory, PaymentMethod } from "./types";

export type ValidationMessages = {
  required: string;
  invalidMoney: string;
  invalidWeight: string;
  positive: string;
  referenceRequired: string;
  noteRequired: string;
  maxItems: string;
  overpayment: string;
};

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function moneySchema(messages: ValidationMessages) {
  return z.string().superRefine((value, context) => {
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
  });
}

function weightSchema(messages: ValidationMessages) {
  return z.string().superRefine((value, context) => {
    if (parseWeightInput(value) === null) {
      context.addIssue({
        code: "custom",
        message: messages.invalidWeight,
      });
    }
  });
}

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

        const amount = parseMoneyInput(value.amount);

        if (amount === null || amount <= 0) {
          context.addIssue({
            code: "custom",
            path: ["amount"],
            message: amount === 0 ? messages.positive : messages.invalidMoney,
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
    costs: z.array(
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

export function paymentSchema(
  messages: ValidationMessages,
  balance: number,
) {
  return z
    .object({
      paymentDate: z.string().regex(datePattern, messages.required),
      amount: z.string(),
      method: z.enum(["cash", "bank_transfer", "other"]),
      reference: z.string(),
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
      } else if (amount > balance) {
        context.addIssue({
          code: "custom",
          path: ["amount"],
          message: messages.overpayment,
        });
      }

      if (value.method === "bank_transfer" && value.reference.trim() === "") {
        context.addIssue({
          code: "custom",
          path: ["reference"],
          message: messages.referenceRequired,
        });
      }
    });
}

export type PaymentFormValues = z.infer<ReturnType<typeof paymentSchema>>;

export function expenseSchema(messages: ValidationMessages) {
  return z
    .object({
      expenseDate: z.string().regex(datePattern, messages.required),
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
    });
}

export type ExpenseFormValues = z.infer<ReturnType<typeof expenseSchema>>;

export function paymentMethodValue(value: string): PaymentMethod {
  return value === "bank_transfer" || value === "other" ? value : "cash";
}

export function expenseCategoryValue(value: string): ExpenseCategory {
  return value === "labor" || value === "loading" || value === "other"
    ? value
    : "transport";
}
