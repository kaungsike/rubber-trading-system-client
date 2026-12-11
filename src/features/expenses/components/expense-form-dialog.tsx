"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { UnitInput } from "@/components/ui/unit-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { todayInYangon } from "@/lib/date";
import { apiFieldErrors } from "@/lib/form-errors";
import { parseMoneyInput } from "@/lib/money";
import { useWarnBeforeLeaving } from "@/lib/use-warn-before-leaving";
import { useTranslations } from "next-intl";

import {
  expenseFormSchema,
  type ExpenseFormValues,
} from "../schemas";
import type { Expense, ExpenseInput } from "../types";
import { VoucherCombobox } from "./voucher-combobox";

const API_FIELD_MAP: Record<string, keyof ExpenseFormValues> = {
  expense_date: "expenseDate",
  category: "category",
  amount: "amount",
  note: "note",
  purchase_id: "link",
  sale_id: "link",
};

type ExpenseFormDialogProps = {
  expense: Expense | null;
  onClose: () => void;
  onSubmit: (input: ExpenseInput) => Promise<void>;
};

export function ExpenseFormDialog({
  expense,
  onClose,
  onSubmit,
}: ExpenseFormDialogProps) {
  const t = useTranslations("expenses");
  const tValidation = useTranslations("validation");

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(
      expenseFormSchema({
        required: tValidation("required"),
        invalidMoney: tValidation("invalidMoney"),
        positive: tValidation("positive"),
        noteRequired: tValidation("noteRequired"),
      }),
    ),
    defaultValues: {
      expenseDate: expense?.expense_date ?? todayInYangon(),
      category: expense?.category ?? "transport",
      amount: expense ? String(expense.amount) : "",
      note: expense?.note ?? "",
      link: expense?.purchase_id
        ? {
            kind: "purchase",
            id: expense.purchase_id,
            voucher_no: `#${expense.purchase_id}`,
            date: "",
          }
        : expense?.sale_id
          ? {
              kind: "sale",
              id: expense.sale_id,
              voucher_no: `#${expense.sale_id}`,
              date: "",
            }
          : null,
    },
  });

  useWarnBeforeLeaving(form.formState.isDirty);

  async function handleSubmit(values: ExpenseFormValues) {
    try {
      await onSubmit({
        expense_date: values.expenseDate,
        category: values.category,
        amount: parseMoneyInput(values.amount) ?? 0,
        note: values.note.trim() || null,
        purchase_id: values.link?.kind === "purchase" ? values.link.id : null,
        sale_id: values.link?.kind === "sale" ? values.link.id : null,
      });
      onClose();
    } catch (error) {
      Object.entries(apiFieldErrors(error)).forEach(([key, message]) => {
        const field = API_FIELD_MAP[key] ?? key;

        form.setError(field as keyof ExpenseFormValues, {
          type: "api",
          message,
        });
      });
    }
  }

  const isSubmitting = form.formState.isSubmitting;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {expense ? t("editTitle") : t("newTitle")}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(handleSubmit)}
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="expenseDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("date")}</FormLabel>
                    <FormControl>
                      <Input type="date" disabled={isSubmitting} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("category")}</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={isSubmitting}
                    >
                      <FormControl>
                        <SelectTrigger aria-label={t("category")}>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(
                          ["transport", "labor", "loading", "other"] as const
                        ).map((category) => (
                          <SelectItem key={category} value={category}>
                            {t(`categories.${category}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("amount")}</FormLabel>
                  <FormControl>
                    <UnitInput
                      unit="Ks"
                      inputMode="numeric"
                      placeholder="0"
                      disabled={isSubmitting}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="link"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("linkVoucher")}</FormLabel>
                  <FormControl>
                    <VoucherCombobox
                      value={field.value}
                      onChange={field.onChange}
                      label={t("linkVoucher")}
                      placeholder={t("linkPlaceholder")}
                      searchPlaceholder={t("linkSearch")}
                      emptyLabel={t("linkEmpty")}
                      purchaseLabel={t("purchase")}
                      saleLabel={t("sale")}
                      clearLabel={t("clearLink")}
                      disabled={isSubmitting}
                    />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    {t("linkHint")}
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("note")}</FormLabel>
                  <FormControl>
                    <Textarea rows={3} disabled={isSubmitting} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={onClose}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t("saving") : t("save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
