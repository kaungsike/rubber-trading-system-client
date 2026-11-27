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

import { apiErrorCode, applyPurchaseApiErrors } from "../form-errors";
import { useRecordPayment } from "../hooks";
import { paymentSchema, type PaymentFormValues } from "../schemas";

type PaymentDialogProps = {
  purchaseId: number | string;
  balance: number;
  onClose: () => void;
};

export function PaymentDialog({
  purchaseId,
  balance,
  onClose,
}: PaymentDialogProps) {
  const t = useTranslations("payments");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const recordPayment = useRecordPayment(purchaseId);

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
  const schema = useMemo(
    () => paymentSchema(messages, balance),
    [messages, balance],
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

  async function onSubmit(values: PaymentFormValues) {
    try {
      await recordPayment.mutateAsync({
        payment_date: values.paymentDate,
        amount: parseMoneyInput(values.amount) ?? 0,
        method: values.method,
        reference: values.reference.trim() || null,
        note: values.note.trim() || null,
      });

      toast.success(t("saved"));
      onClose();
    } catch (error) {
      applyPurchaseApiErrors(error, (name, message) =>
        form.setError(name as keyof PaymentFormValues, {
          type: "api",
          message,
        }),
      );

      if (apiErrorCode(error) === "overpayment") {
        form.setError("amount", {
          type: "api",
          message: t("overpayment"),
        });
      }
    }
  }

  const isSubmitting = form.formState.isSubmitting || recordPayment.isPending;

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
          <DialogTitle>{t("addPayment")}</DialogTitle>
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
                name="paymentDate"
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
                        aria-invalid={Boolean(form.formState.errors.amount) || undefined}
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
                  <FormLabel>{t("method")}</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={isSubmitting}
                  >
                    <FormControl>
                      <SelectTrigger aria-label={t("method")}>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="cash">
                        {t("methodLabels.cash")}
                      </SelectItem>
                      <SelectItem value="bank_transfer">
                        {t("methodLabels.bankTransfer")}
                      </SelectItem>
                      <SelectItem value="other">
                        {t("methodLabels.other")}
                      </SelectItem>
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
                  <FormLabel>{t("reference")}</FormLabel>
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
