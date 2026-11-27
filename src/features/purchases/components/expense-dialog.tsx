"use client";

import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { todayInYangon } from "@/lib/date";
import { parseMoneyInput } from "@/lib/money";

import { applyPurchaseApiErrors } from "../form-errors";
import { useCreateExpense } from "../hooks";
import { expenseSchema, type ExpenseFormValues } from "../schemas";

type ExpenseDialogProps = {
  purchaseId: number | string;
  onClose: () => void;
};

export function ExpenseDialog({ purchaseId, onClose }: ExpenseDialogProps) {
  const t = useTranslations("expenses");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const createExpense = useCreateExpense(purchaseId);

  const messages = useMemo(
    () => ({
      required: tValidation("required"),
      invalidMoney: tValidation("invalidMoney"),
      invalidWeight: tValidation("invalidWeight"),
      positive: tValidation("positive"),
      referenceRequired: tValidation("referenceRequired"),
      noteRequired: tValidation("noteRequired"),
      maxItems: tValidation("maxItems"),
      overpayment: tValidation("overpayment"),
    }),
    [tValidation],
  );
  const schema = useMemo(() => expenseSchema(messages), [messages]);

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      expenseDate: todayInYangon(),
      category: "transport",
      amount: "",
      note: "",
    },
  });

  async function onSubmit(values: ExpenseFormValues) {
    try {
      await createExpense.mutateAsync({
        expense_date: values.expenseDate,
        category: values.category,
        amount: parseMoneyInput(values.amount) ?? 0,
        note: values.note.trim() || null,
      });

      toast.success(t("saved"));
      onClose();
    } catch (error) {
      applyPurchaseApiErrors(error, (name, message) =>
        form.setError(name as keyof ExpenseFormValues, {
          type: "api",
          message,
        }),
      );
    }
  }

  const isSubmitting = form.formState.isSubmitting || createExpense.isPending;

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
          <DialogTitle>{t("addCost")}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="expenseDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("date")}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} disabled={isSubmitting} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("amount")}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="numeric"
                        disabled={isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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
                      {(["transport", "labor", "loading", "other"] as const).map(
                        (category) => (
                          <SelectItem key={category} value={category}>
                            {t(`categories.${category}`)}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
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
                    <Textarea {...field} rows={2} disabled={isSubmitting} />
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
                {tCommon("cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t("submitting") : t("submit")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
