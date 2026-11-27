"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { DocumentPaymentDialog } from "@/components/shared/document-payment-dialog";

import { useRecordPayment } from "../hooks";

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
      title: t("addPayment"),
      date: t("date"),
      amount: t("amount"),
      method: t("method"),
      reference: t("reference"),
      note: t("note"),
      submit: t("submit"),
      submitting: t("submitting"),
      overpayment: t("overpayment"),
      cancel: tCommon("cancel"),
      methodLabels: {
        cash: t("methodLabels.cash"),
        bankTransfer: t("methodLabels.bankTransfer"),
        other: t("methodLabels.other"),
      },
    }),
    [t, tCommon],
  );

  async function onSubmit(input: {
    payment_date: string;
    amount: number;
    method: "cash" | "bank_transfer" | "other";
    reference: string | null;
    note: string | null;
  }) {
    await recordPayment.mutateAsync(input);
    toast.success(t("saved"));
  }

  return (
    <DocumentPaymentDialog
      balance={balance}
      validationMessages={validationMessages}
      labels={labels}
      isPending={recordPayment.isPending}
      onSubmit={onSubmit}
      onClose={onClose}
    />
  );
}
