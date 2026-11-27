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
  paymentSchema,
  type PaymentFormValues,
  type ValidationMessages,
} from "@/lib/document-schemas";
import { apiErrorCode, apiFieldErrors } from "@/lib/form-errors";
import { parseMoneyInput } from "@/lib/money";

export type DocumentPaymentInput = {
  payment_date: string;
  amount: number;
  method: "cash" | "bank_transfer" | "other";
  reference: string | null;
  note: string | null;
};

export type DocumentPaymentLabels = {
  title: string;
  date: string;
  amount: string;
  method: string;
  reference: string;
  note: string;
  submit: string;
  submitting: string;
  overpayment: string;
  cancel: string;
  methodLabels: {
    cash: string;
    bankTransfer: string;
    other: string;
  };
};

type DocumentPaymentDialogProps = {
  balance: number;
  validationMessages: ValidationMessages;
  labels: DocumentPaymentLabels;
  isPending?: boolean;
  onSubmit: (input: DocumentPaymentInput) => Promise<unknown>;
  onClose: () => void;
};

const API_FIELD_MAP: Record<string, keyof PaymentFormValues> = {
  payment_date: "paymentDate",
  "payment date": "paymentDate",
  amount: "amount",
  method: "method",
  reference: "reference",
  note: "note",
};

export function DocumentPaymentDialog({
  balance,
  validationMessages,
  labels,
  isPending = false,
  onSubmit,
  onClose,
}: DocumentPaymentDialogProps) {
  const schema = useMemo(
    () => paymentSchema(validationMessages, balance),
    [validationMessages, balance],
  );

  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      paymentDate: todayInYangon(),
      amount: "",
      method: "cash",
      reference: "",
      note: "",
    },
  });

  async function handleSubmit(values: PaymentFormValues) {
    try {
      await onSubmit({
        payment_date: values.paymentDate,
        amount: parseMoneyInput(values.amount) ?? 0,
        method: values.method,
        reference: values.reference.trim() || null,
        note: values.note.trim() || null,
      });
      onClose();
    } catch (error) {
      Object.entries(apiFieldErrors(error)).forEach(([key, message]) => {
        const field = API_FIELD_MAP[key] ?? key;

        form.setError(field as keyof PaymentFormValues, {
          type: "api",
          message,
        });
      });

      if (apiErrorCode(error) === "overpayment") {
        form.setError("amount", {
          type: "api",
          message: labels.overpayment,
        });
      }
    }
  }

  const isSubmitting = form.formState.isSubmitting || isPending;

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
                name="paymentDate"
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
              name="method"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{labels.method}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger aria-label={labels.method}>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="cash">{labels.methodLabels.cash}</SelectItem>
                      <SelectItem value="bank_transfer">
                        {labels.methodLabels.bankTransfer}
                      </SelectItem>
                      <SelectItem value="other">{labels.methodLabels.other}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="reference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{labels.reference}</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={isSubmitting} />
                  </FormControl>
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
