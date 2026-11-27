"use client";

import { useMemo } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { todayInYangon } from "@/lib/date";
import {
  expenseSchema,
  type ExpenseFormValues,
  type ValidationMessages,
} from "@/lib/document-schemas";
import { apiFieldErrors } from "@/lib/form-errors";
import { parseMoneyInput } from "@/lib/money";

export type DocumentExpenseInput = {
  expense_date: string;
  category: "transport" | "labor" | "loading" | "other";
  amount: number;
  note: string | null;
};

export type DocumentExpenseLabels = {
  title: string;
  date: string;
  category: string;
  amount: string;
  note: string;
  submit: string;
  submitting: string;
  cancel: string;
  categoryLabels: {
    transport: string;
    labor: string;
    loading: string;
    other: string;
  };
};

type DocumentExpenseDialogProps = {
  validationMessages: ValidationMessages;
  labels: DocumentExpenseLabels;
  onSubmit: (input: DocumentExpenseInput) => Promise<unknown>;
  onClose: () => void;
};

const API_FIELD_MAP: Record<string, keyof ExpenseFormValues> = {
  expense_date: "expenseDate",
  "expense date": "expenseDate",
  category: "category",
  amount: "amount",
  note: "note",
};

export function DocumentExpenseDialog({
  validationMessages,
  labels,
  onSubmit,
  onClose,
}: DocumentExpenseDialogProps) {
  const schema = useMemo(
    () => expenseSchema(validationMessages),
    [validationMessages],
  );

  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      expenseDate: todayInYangon(),
      category: "transport",
      amount: "",
      note: "",
    },
  });

  async function handleSubmit(values: ExpenseFormValues) {
    try {
      await onSubmit({
        expense_date: values.expenseDate,
        category: values.category,
        amount: parseMoneyInput(values.amount) ?? 0,
        note: values.note.trim() || null,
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
          <DialogTitle>{labels.title}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="expenseDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{labels.date}</FormLabel>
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
                render={({ field, fieldState }) => (
                  <FormItem>
                    <FormLabel>{labels.amount}</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        inputMode="numeric"
                        disabled={isSubmitting}
                        aria-invalid={Boolean(fieldState.error) || undefined}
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
                  <FormLabel>{labels.category}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger aria-label={labels.category}>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="transport">
                        {labels.categoryLabels.transport}
                      </SelectItem>
                      <SelectItem value="labor">
                        {labels.categoryLabels.labor}
                      </SelectItem>
                      <SelectItem value="loading">
                        {labels.categoryLabels.loading}
                      </SelectItem>
                      <SelectItem value="other">
                        {labels.categoryLabels.other}
                      </SelectItem>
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
                  <FormLabel>{labels.note}</FormLabel>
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
                {labels.cancel}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? labels.submitting : labels.submit}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
