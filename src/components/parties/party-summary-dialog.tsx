"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatKyats } from "@/lib/format";
import { buyerApi, sellerApi } from "@/lib/master-data-api";
import type { BuyerSummary, SellerSummary } from "@/lib/api-contracts";

import type { Party, PartyKind } from "./shared";

type PartySummaryDialogProps = {
  kind: PartyKind;
  party: Party;
  onClose: () => void;
};

type SummaryAmounts = {
  first: number;
  second: number;
  outstanding: number;
  vouchers: number;
};

function summaryAmounts(
  summary: SellerSummary | BuyerSummary | undefined,
): SummaryAmounts | null {
  if (!summary) {
    return null;
  }

  const shared = {
    outstanding: summary.outstanding_balance,
    vouchers: summary.voucher_count,
  };

  if ("total_bought" in summary) {
    return { ...shared, first: summary.total_bought, second: summary.total_paid };
  }

  return { ...shared, first: summary.total_sold, second: summary.total_received };
}

export function PartySummaryDialog({
  kind,
  party,
  onClose,
}: PartySummaryDialogProps) {
  const t = useTranslations(kind);
  const tCommon = useTranslations("common");
  const tApi = useTranslations("api");

  const query = useQuery({
    queryKey: ["party-summary", kind, party.id],
    queryFn: () =>
      (kind === "sellers" ? sellerApi : buyerApi)
        .summary(party.id)
        .then((response) => response.data),
  });

  const values = summaryAmounts(query.data);
  const firstLabel = kind === "sellers" ? t("totalBought") : t("totalSold");
  const secondLabel = kind === "sellers" ? t("totalPaid") : t("totalReceived");

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("summary")}</DialogTitle>
          <DialogDescription>{party.name}</DialogDescription>
        </DialogHeader>

        {query.isPending ? (
          <p className="text-sm text-muted-foreground">{tCommon("loading")}</p>
        ) : query.isError || !values ? (
          <p className="text-sm text-muted-foreground">
            {tApi("requestFailed")}
          </p>
        ) : (
          <dl className="grid gap-3 sm:grid-cols-2">
            <SummaryItem label={firstLabel} value={formatKyats(values.first)} />
            <SummaryItem label={secondLabel} value={formatKyats(values.second)} />
            <SummaryItem
              label={t("outstanding")}
              value={formatKyats(values.outstanding)}
            />
            <SummaryItem
              label={t("voucherCount")}
              value={String(values.vouchers)}
            />
          </dl>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm font-medium">{value}</dd>
    </div>
  );
}
