import { z } from "zod";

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
import {
  parseMoneyInput,
  parseWeightInput,
  weightToHundredths,
} from "@/lib/money";

import type {
  CreateSaleInput,
  ExpenseInput,
  PaymentInput,
  SaleLineInput,
  SalePreviewInput,
  SaleSelectionInput,
  UpdateSaleInput,
} from "./types";

export {
  expenseCategoryValue,
  expenseSchema,
  paymentMethodValue,
  paymentSchema,
  type ExpenseFormValues,
  type PaymentFormValues,
  type ValidationMessages,
};

export function saleFormSchema(messages: ValidationMessages) {
  return z
    .object({
      buyerId: z
        .number({ error: messages.required })
        .int()
        .positive(messages.required),
      saleDate: z.string().regex(datePattern, messages.required),
      note: z.string().max(2000),
      mode: z.enum(["all_stock", "date_range", "rubber_type", "manual"]),
      dateRange: z.object({
        preset: z.enum(["today", "this_week", "this_month", "custom"]),
        from: z.string(),
        to: z.string(),
      }),
      rubberTypeId: z.number().int().positive().nullable(),
      manualLotIds: z.array(z.number().int().positive()),
      autoFill: z.boolean(),
      sellPricePerLb: z.string(),
      lines: z
        .array(
          z.object({
            purchaseItemId: z
              .number({ error: messages.required })
              .int()
              .positive(messages.required),
            rubberTypeId: z
              .number({ error: messages.required })
              .int()
              .positive(messages.required),
            lotVoucherNo: z.string().optional(),
            purchaseDate: z.string().optional(),
            costPricePerLb: z.number().int().nonnegative(),
            remainingLb: z.string(),
            weightOutLb: weightSchema(messages),
            weightSoldLb: weightSchema(messages),
            sellPricePerLb: moneySchema(messages),
          }),
        )
        .max(200, messages.maxItems),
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
                  message:
                    amount === 0 ? messages.positive : messages.invalidMoney,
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
        )
        .max(50, messages.maxItems),
    })
    .superRefine((value, context) => {
      if (value.mode === "manual") {
        if (value.lines.length === 0) {
          context.addIssue({
            code: "custom",
            path: ["lines"],
            message: messages.required,
          });
        }

        if (value.autoFill) {
          context.addIssue({
            code: "custom",
            path: ["autoFill"],
            message: messages.required,
          });
        }
      } else {
        const defaultPrice = parseMoneyInput(value.sellPricePerLb);

        if (value.lines.length === 0 && !value.autoFill) {
          context.addIssue({
            code: "custom",
            path: ["lines"],
            message: messages.required,
          });
        }

        if (
          value.lines.length === 0 &&
          value.autoFill &&
          (defaultPrice === null || defaultPrice < 1)
        ) {
          context.addIssue({
            code: "custom",
            path: ["sellPricePerLb"],
            message: messages.invalidMoney,
          });
        }
      }

      if (
        value.mode === "date_range" &&
        value.dateRange.preset === "custom"
      ) {
        if (!datePattern.test(value.dateRange.from)) {
          context.addIssue({
            code: "custom",
            path: ["dateRange", "from"],
            message: messages.required,
          });
        }

        if (!datePattern.test(value.dateRange.to)) {
          context.addIssue({
            code: "custom",
            path: ["dateRange", "to"],
            message: messages.required,
          });
        }
      }

      if (value.mode === "rubber_type" && value.rubberTypeId === null) {
        context.addIssue({
          code: "custom",
          path: ["rubberTypeId"],
          message: messages.required,
        });
      }

      value.lines.forEach((line, index) => {
        const sold = weightToHundredths(line.weightSoldLb);
        const out = weightToHundredths(line.weightOutLb);

        if (sold > out) {
          context.addIssue({
            code: "custom",
            path: ["lines", index, "weightSoldLb"],
            message: messages.invalidWeight,
          });
        }
      });
    });
}

export type SaleFormValues = z.infer<ReturnType<typeof saleFormSchema>>;

function nullableText(value: string): string | null {
  const trimmed = value.trim();

  return trimmed === "" ? null : trimmed;
}

function optionalMoney(value: string): number | null {
  const amount = parseMoneyInput(value);

  return amount === null || amount <= 0 ? null : amount;
}

function formLines(values: SaleFormValues): SaleLineInput[] {
  return values.lines.map((line) => ({
    purchase_item_id: line.purchaseItemId,
    weight_out_lb: parseWeightInput(line.weightOutLb) ?? "0.00",
    weight_sold_lb: parseWeightInput(line.weightSoldLb) ?? "0.00",
    sell_price_per_lb: parseMoneyInput(line.sellPricePerLb) ?? 0,
  }));
}

function initialPayment(values: SaleFormValues): PaymentInput | undefined {
  const amount = optionalMoney(values.initialPayment.amount);

  if (!values.initialPayment.enabled || amount === null) {
    return undefined;
  }

  return {
    payment_date: values.saleDate,
    amount,
    method: values.initialPayment.method,
    reference: nullableText(values.initialPayment.reference),
    note: nullableText(values.initialPayment.note),
  };
}

function costInputs(values: SaleFormValues): ExpenseInput[] {
  return values.costs.map((cost) => ({
    expense_date: values.saleDate,
    category: cost.category,
    amount: parseMoneyInput(cost.amount) ?? 0,
    note: nullableText(cost.note),
  }));
}

export type SaleUpdateFields = Partial<
  Record<"buyer" | "saleDate" | "note" | "allocation", boolean>
>;

function saleSelectionInput(values: SaleFormValues): SaleSelectionInput {
  const input: SaleSelectionInput = {
    buyer_id: values.buyerId,
    sale_date: values.saleDate,
    mode: values.mode,
    date_range: {
      preset: values.dateRange.preset,
      from: nullableText(values.dateRange.from),
      to: nullableText(values.dateRange.to),
    },
    rubber_type_id: values.rubberTypeId,
    auto_fill: values.autoFill,
    sell_price_per_lb: optionalMoney(values.sellPricePerLb),
    lines: formLines(values),
  };

  if (values.manualLotIds.length > 0) {
    input.manual_lots = values.manualLotIds;
  }

  return input;
}

/** Build the POST /sales/preview body from validated form values. */
export function buildSalePreviewInput(values: SaleFormValues): SalePreviewInput {
  const input: SalePreviewInput = saleSelectionInput(values);
  const payment = initialPayment(values);

  if (payment) {
    input.initial_payment = payment;
  }

  const costs = costInputs(values);

  if (costs.length > 0) {
    input.costs = costs;
  }

  return input;
}

/** Build the POST /sales body. Payments and costs are optional extras. */
export function buildSaleCreateInput(values: SaleFormValues): CreateSaleInput {
  return {
    ...buildSalePreviewInput(values),
    note: nullableText(values.note),
  };
}

/** Build the PATCH /sales/{id} body from only the sections that changed. */
export function buildSaleUpdateInput(
  values: SaleFormValues,
  fields: SaleUpdateFields = {},
): UpdateSaleInput {
  const input: UpdateSaleInput = {};

  if (fields.buyer ?? true) {
    input.buyer_id = values.buyerId;
  }

  if (fields.saleDate ?? true) {
    input.sale_date = values.saleDate;
  }

  if (fields.note ?? true) {
    input.note = nullableText(values.note);
  }

  if (fields.allocation ?? true) {
    Object.assign(input, saleSelectionInput(values));
  }

  return input;
}
