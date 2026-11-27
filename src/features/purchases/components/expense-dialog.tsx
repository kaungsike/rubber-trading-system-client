"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { DocumentExpenseDialog } from "@/components/shared/document-expense-dialog";

import { useCreateExpense } from "../hooks";

type ExpenseDialogProps = {
  purchaseId: number | string;
  onClose: () => void;
};

export function ExpenseDialog({ purchaseId, onClose }: ExpenseDialogProps) {
  const t = useTranslations("expenses");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const createExpense = useCreateExpense(purchaseId);

  const validationMessages = useMemo(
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

  const labels = useMemo(
    () => ({
      title: t("addCost"),
      date: t("date"),
      category: t("category"),
      amount: t("amount"),
      note: t("note"),
      submit: t("submit"),
      submitting: t("submitting"),
      cancel: tCommon("cancel"),
      categoryLabels: {
        transport: t("categories.transport"),
        labor: t("categories.labor"),
        loading: t("categories.loading"),
        other: t("categories.other"),
      },
    }),
    [t, tCommon],
  );

  async function onSubmit(input: {
    expense_date: string;
    category: "transport" | "labor" | "loading" | "other";
    amount: number;
    note: string | null;
  }) {
    await createExpense.mutateAsync(input);
    toast.success(t("saved"));
  }

  return (
    <DocumentExpenseDialog
      validationMessages={validationMessages}
      labels={labels}
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}
