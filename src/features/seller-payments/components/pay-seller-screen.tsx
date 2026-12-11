"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  HandCoins,
  Home,
  ListOrdered,
  Printer,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UnitInput } from "@/components/ui/unit-input";
import { purchasesApi } from "@/features/purchases/api";
import {
  resolveSuccessPrintSize,
  storeVoucherSize,
} from "@/features/purchases/voucher-print-size";
import { todayInYangon } from "@/lib/date";
import { apiErrorCode } from "@/lib/form-errors";
import { formatDate, formatKyats } from "@/lib/format";
import { sellersApi } from "@/lib/master-data-api";
import { cn } from "@/lib/utils";

import { sellerPaymentKeys, useSellerUnpaidVouchers } from "../hooks";
import {
  joinPreviewParts,
  mapPayApiError,
  parseKyatInput,
  paymentDateBeforeAllocatedVoucher,
  splitPaymentAcrossVouchers,
  totalRemainingKs,
  validatePayAmount,
  type PaymentAllocation,
} from "../pay";

function displayDate(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return formatDate(new Date(year, (month ?? 1) - 1, day ?? 1));
}

type SubmitState = {
  allocations: PaymentAllocation[];
  amountKs: number;
  totalBeforeKs: number;
  paymentDate: string;
  note: string | null;
};

type FieldErrors = {
  amount?: "api" | "over";
  date?: "api" | "future" | "beforeVoucher";
  note?: boolean;
  generic?: boolean;
};

export function PaySellerScreen({ sellerId }: { sellerId: string }) {
  const t = useTranslations("paySellers");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const queryClient = useQueryClient();
  const today = todayInYangon();

  const sellerQuery = useQuery({
    queryKey: ["pay-sellers", "seller", sellerId],
    queryFn: () => sellersApi.show(sellerId).then((response) => response.data),
  });
  const vouchersQuery = useSellerUnpaidVouchers(sellerId);
  const vouchers = useMemo(() => vouchersQuery.data ?? [], [vouchersQuery.data]);
  const totalRemaining = totalRemainingKs(vouchers);
  const sellerName = sellerQuery.data?.name ?? "";

  const [vouchersOpen, setVouchersOpen] = useState(false);
  const [mode, setMode] = useState<"all" | "part">("all");
  const [partRaw, setPartRaw] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [paymentDate, setPaymentDate] = useState(today);
  const [note, setNote] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [apiErrors, setApiErrors] = useState<FieldErrors>({});
  const [partial, setPartial] = useState<{
    submit: SubmitState;
    applied: PaymentAllocation[];
  } | null>(null);
  const [success, setSuccess] = useState<{
    paidKs: number;
    remainingKs: number;
    firstVoucherId: string | number;
  } | null>(null);

  const amountKs = mode === "all" ? totalRemaining : parseKyatInput(partRaw);
  const amountValidation = validatePayAmount(amountKs, totalRemaining);
  const allocations = amountValidation.ok
    ? splitPaymentAcrossVouchers(vouchers, amountKs)
    : [];
  const dateIsFuture = paymentDate > today;
  const dateBeforeVoucher =
    !dateIsFuture && paymentDateBeforeAllocatedVoucher(paymentDate, allocations);
  const canSubmit = amountValidation.ok && !dateIsFuture && !dateBeforeVoucher;

  const previewText = joinPreviewParts(
    allocations.map((allocation) =>
      t("previewPart", {
        voucher: allocation.voucherNo,
        amount: formatKyats(allocation.amountKs),
      }),
    ),
    t("previewJoin"),
  );

  const amountErrorText =
    partial || apiErrors.amount
      ? apiErrors.amount === "over"
        ? t("amountOver")
        : t("apiAmount")
      : mode === "part" && !amountValidation.ok
        ? amountValidation.error === "over"
          ? t("amountOver")
          : t("amountInvalid")
        : null;
  const dateErrorText = dateIsFuture
    ? t("dateFuture")
    : dateBeforeVoucher
      ? t("dateBeforeVoucher")
      : apiErrors.date
        ? t("apiDate")
        : null;

  function invalidateSellerData() {
    void queryClient.invalidateQueries({ queryKey: sellerPaymentKeys.owed() });
    void queryClient.invalidateQueries({
      queryKey: sellerPaymentKeys.vouchers(sellerId),
    });
    void queryClient.invalidateQueries({
      queryKey: ["sellers", "summary", sellerId],
    });
  }

  async function recordAllocations(
    submit: SubmitState,
    applied: PaymentAllocation[],
  ): Promise<PaymentAllocation[]> {
    for (const allocation of submit.allocations) {
      await purchasesApi.payments.create(allocation.voucherId, {
        payment_date: submit.paymentDate,
        amount: allocation.amountKs,
        method: "cash",
        reference: null,
        note: submit.note,
      });
      applied.push(allocation);
      invalidateSellerData();
    }
    return applied;
  }

  async function finishSuccess(totalPaidKs: number, firstVoucherId: string | number, totalBeforeKs: number) {
    setPartial(null);
    setConfirmOpen(false);
    invalidateSellerData();
    const fresh = await vouchersQuery.refetch();
    setSuccess({
      paidKs: totalPaidKs,
      remainingKs: fresh.data
        ? totalRemainingKs(fresh.data)
        : Math.max(0, totalBeforeKs - totalPaidKs),
      firstVoucherId,
    });
  }

  function applyApiError(error: unknown, appliedTotalKs: number) {
    const mapped = mapPayApiError(error);
    setApiErrors({
      amount: mapped.amount
        ? apiErrorCode(error) === "overpayment"
          ? "over"
          : "api"
        : undefined,
      date: mapped.date ? "api" : undefined,
      note: mapped.note ? true : undefined,
      generic: mapped.generic || appliedTotalKs > 0,
    });
  }

  async function handleConfirmPay() {
    if (!amountValidation.ok || dateIsFuture || dateBeforeVoucher) return;
    const submit: SubmitState = {
      allocations,
      amountKs: amountValidation.amountKs,
      totalBeforeKs: totalRemaining,
      paymentDate,
      note: note.trim() ? note.trim() : null,
    };
    setIsSaving(true);
    setApiErrors({});
    const appliedSoFar: PaymentAllocation[] = [];
    try {
      const applied = await recordAllocations(submit, appliedSoFar);
      await finishSuccess(
        submit.amountKs,
        applied[0]?.voucherId ?? submit.allocations[0]?.voucherId ?? "",
        submit.totalBeforeKs,
      );
    } catch (error) {
      if (appliedSoFar.length > 0) {
        setPartial({ submit, applied: appliedSoFar });
        setConfirmOpen(false);
      }
      applyApiError(error, appliedSoFar.length);
      if (appliedSoFar.length === 0) {
        setConfirmOpen(false);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRetryRest() {
    if (!partial || isSaving) return;
    setIsSaving(true);
    setApiErrors({});
    const appliedSoFar = [...partial.applied];
    const appliedSum = appliedSoFar.reduce((sum, a) => sum + a.amountKs, 0);
    const leftKs = partial.submit.amountKs - appliedSum;
    try {
      const fresh = await vouchersQuery.refetch();
      const freshVouchers = fresh.data ?? [];
      const rest = splitPaymentAcrossVouchers(freshVouchers, leftKs);
      const retrySubmit: SubmitState = {
        ...partial.submit,
        allocations: rest,
        totalBeforeKs: totalRemainingKs(freshVouchers),
      };
      const applied = await recordAllocations(retrySubmit, appliedSoFar);
      await finishSuccess(
        partial.submit.amountKs,
        applied[0]?.voucherId ?? "",
        partial.submit.totalBeforeKs,
      );
    } catch (error) {
      setPartial({ submit: partial.submit, applied: appliedSoFar });
      applyApiError(error, appliedSum);
    } finally {
      setIsSaving(false);
    }
  }

  function handlePrint() {
    storeVoucherSize(resolveSuccessPrintSize());
    router.push(`/purchases/${success?.firstVoucherId}/print`);
  }

  if (success) {
    return (
      <div className="mx-auto w-full max-w-[640px] space-y-6 px-4 py-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <CheckCircle2 className="size-16 text-green-600" aria-hidden="true" />
          <h1 className="text-3xl font-bold">{t("successTitle")}</h1>
        </div>
        <div className="space-y-2 rounded-2xl border p-4 text-lg">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">{t("amountPaid")}</span>
            <span className="font-bold text-green-600 tabular-nums">
              {formatKyats(success.paidKs)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">{t("remainingNow")}</span>
            <span
              className={cn(
                "font-bold tabular-nums",
                success.remainingKs > 0 && "text-destructive",
              )}
            >
              {formatKyats(success.remainingKs)}
            </span>
          </div>
        </div>
        <div className="space-y-3">
          <Button type="button" className="h-14 w-full text-lg" onClick={handlePrint}>
            <Printer className="mr-2 size-5" aria-hidden="true" />
            {t("printReceipt")}
          </Button>
          <Button type="button" variant="outline" className="h-14 w-full text-lg" asChild>
            <Link href="/pay-sellers">
              <ListOrdered className="mr-2 size-5" aria-hidden="true" />
              {t("toOwedList")}
            </Link>
          </Button>
          <Button type="button" variant="outline" className="h-14 w-full text-lg" asChild>
            <Link href="/">
              <Home className="mr-2 size-5" aria-hidden="true" />
              {t("home")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[640px] space-y-5 px-4 pb-56 pt-4">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-12 w-12 shrink-0"
          asChild
        >
          <Link href="/pay-sellers" aria-label={tCommon("back")}>
            <ArrowLeft className="size-6" aria-hidden="true" />
          </Link>
        </Button>
        <h1 className="min-w-0 truncate text-2xl font-bold">{sellerName}</h1>
      </div>

      <div className="space-y-1 rounded-2xl border p-4">
        <p className="text-base text-muted-foreground">{t("remaining")}</p>
        <p className="text-3xl font-bold text-destructive tabular-nums">
          {formatKyats(totalRemaining)}
        </p>
      </div>

      {vouchersQuery.isPending ? (
        <div className="space-y-3" aria-hidden="true">
          <div className="h-12 animate-pulse rounded-xl bg-muted" />
          <div className="h-32 animate-pulse rounded-xl bg-muted" />
        </div>
      ) : vouchersQuery.isError ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <p role="alert" className="text-lg font-medium text-destructive">
            {t("genericError")}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-12 px-6 text-lg"
            onClick={() => void vouchersQuery.refetch()}
          >
            {tCommon("retry")}
          </Button>
        </div>
      ) : vouchers.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <CheckCircle2 className="size-12 text-green-600" aria-hidden="true" />
          <p className="text-lg font-bold">{t("noVouchers")}</p>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <button
              type="button"
              aria-expanded={vouchersOpen}
              onClick={() => setVouchersOpen((open) => !open)}
              className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 text-lg font-medium"
            >
              {vouchersOpen ? t("hideVouchers") : t("viewVouchers")}
              <ChevronDown
                className={cn("size-6 shrink-0 transition-transform", vouchersOpen && "rotate-180")}
                aria-hidden="true"
              />
            </button>
            {vouchersOpen ? (
              <div className="space-y-3">
                {vouchers.map((voucher) => (
                  <div key={voucher.id} className="space-y-1 rounded-xl border p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-lg font-bold">{voucher.voucherNo}</p>
                      <p className="text-sm text-muted-foreground">
                        {displayDate(voucher.date)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-base">
                      <span className="text-muted-foreground">{t("voucherTotal")}</span>
                      <span className="tabular-nums">{formatKyats(voucher.totalKs)}</span>
                    </div>
                    <div className="flex items-center justify-between text-base">
                      <span className="text-muted-foreground">{t("voucherPaid")}</span>
                      <span className="tabular-nums">{formatKyats(voucher.paidKs)}</span>
                    </div>
                    <div className="flex items-center justify-between text-base">
                      <span className="text-muted-foreground">{t("voucherRemaining")}</span>
                      <span className="font-bold text-destructive tabular-nums">
                        {formatKyats(voucher.remainingKs)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {partial ? (
            <div className="space-y-3 rounded-xl border border-destructive/40 p-4">
              <p className="font-bold text-destructive">{t("partialApplied")}</p>
              {partial.applied.map((allocation) => (
                <p key={allocation.voucherId} className="text-base">
                  {t("previewPart", {
                    voucher: allocation.voucherNo,
                    amount: formatKyats(allocation.amountKs),
                  })}
                </p>
              ))}
              {apiErrors.generic ? (
                <p role="alert" className="font-medium text-destructive">
                  {t("genericError")}
                </p>
              ) : null}
              <Button
                type="button"
                className="h-14 w-full text-lg"
                disabled={isSaving}
                onClick={() => void handleRetryRest()}
              >
                {t("retryRest")}
              </Button>
            </div>
          ) : null}

          <div className="space-y-3" role="radiogroup" aria-label={t("amountLabel")}>
            <label className="block cursor-pointer">
              <input
                type="radio"
                name="pay-mode"
                className="peer sr-only"
                checked={mode === "all"}
                onChange={() => {
                  setMode("all");
                  setApiErrors({});
                }}
              />
              <span className="flex min-h-14 items-center gap-3 rounded-xl border p-4 text-lg peer-checked:border-primary peer-checked:bg-primary/5 peer-checked:font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-ring">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border">
                  {mode === "all" ? <Check className="size-4" aria-hidden="true" /> : null}
                </span>
                {t("payAll")}
                <span className="ml-auto font-bold text-destructive tabular-nums">
                  {formatKyats(totalRemaining)}
                </span>
              </span>
            </label>

            <label className="block cursor-pointer">
              <input
                type="radio"
                name="pay-mode"
                className="peer sr-only"
                checked={mode === "part"}
                onChange={() => {
                  setMode("part");
                  setApiErrors({});
                }}
              />
              <span className="flex min-h-14 items-center gap-3 rounded-xl border p-4 text-lg peer-checked:border-primary peer-checked:bg-primary/5 peer-checked:font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-ring">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border">
                  {mode === "part" ? <Check className="size-4" aria-hidden="true" /> : null}
                </span>
                {t("payPart")}
              </span>
            </label>

            {mode === "part" ? (
              <div className="space-y-2">
                <label htmlFor="pay-amount" className="text-base font-medium">
                  {t("amountLabel")}
                </label>
                <UnitInput
                  id="pay-amount"
                  unit="Ks"
                  value={partRaw}
                  onChange={(event) => {
                    setPartRaw(event.target.value.replace(/[^0-9,]/g, ""));
                    setApiErrors({});
                  }}
                  inputMode="numeric"
                  placeholder="0"
                  aria-invalid={Boolean(amountErrorText)}
                  className="h-14 text-xl tabular-nums"
                />
                {amountValidation.ok ? (
                  <p className="text-base text-muted-foreground tabular-nums">
                    {t("remainingAfter", {
                      amount: formatKyats(totalRemaining - amountValidation.amountKs),
                    })}
                  </p>
                ) : null}
              </div>
            ) : null}

            {amountErrorText ? (
              <p role="alert" className="font-medium text-destructive">
                {amountErrorText}
              </p>
            ) : null}
          </div>

          {previewText && amountValidation.ok ? (
            <p className="rounded-xl bg-muted p-4 text-base leading-relaxed">{previewText}</p>
          ) : null}

          <div className="space-y-3">
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((open) => !open)}
              className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 text-lg font-medium"
            >
              {t("more")}
              <ChevronDown
                className={cn("size-6 shrink-0 transition-transform", moreOpen && "rotate-180")}
                aria-hidden="true"
              />
            </button>
            {moreOpen ? (
              <div className="space-y-4 rounded-xl border p-4">
                <div className="space-y-2">
                  <label htmlFor="pay-date" className="text-base font-medium">
                    {t("paymentDate")}
                  </label>
                  <Input
                    id="pay-date"
                    type="date"
                    value={paymentDate}
                    max={today}
                    onChange={(event) => {
                      setPaymentDate(event.target.value);
                      setApiErrors({});
                    }}
                    aria-invalid={Boolean(dateErrorText)}
                    className="h-12 text-lg"
                  />
                  {dateErrorText ? (
                    <p role="alert" className="font-medium text-destructive">
                      {dateErrorText}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <label htmlFor="pay-note" className="text-base font-medium">
                    {t("note")}
                  </label>
                  <textarea
                    id="pay-note"
                    value={note}
                    onChange={(event) => {
                      setNote(event.target.value);
                      setApiErrors({});
                    }}
                    rows={2}
                    className="flex min-h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-2 focus-visible:outline-ring"
                  />
                  {apiErrors.note ? (
                    <p role="alert" className="font-medium text-destructive">
                      {t("apiNote")}
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </>
      )}

      {vouchers.length > 0 && !partial ? (
        <div className="fixed inset-x-0 bottom-16 z-40 border-t bg-background/95 backdrop-blur lg:bottom-0">
          <div className="mx-auto w-full max-w-[640px] space-y-2 p-3">
            {apiErrors.generic ? (
              <div className="flex items-center gap-2">
                <p role="alert" className="flex-1 font-medium text-destructive">
                  {t("genericError")}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 shrink-0 text-lg"
                  disabled={isSaving || !canSubmit}
                  onClick={() => void handleConfirmPay()}
                >
                  {tCommon("retry")}
                </Button>
              </div>
            ) : null}
            <Button
              type="button"
              className="h-14 w-full text-lg"
              disabled={!canSubmit || isSaving}
              onClick={() => setConfirmOpen(true)}
            >
              <HandCoins className="mr-2 size-5" aria-hidden="true" />
              {t("pay")}
            </Button>
          </div>
        </div>
      ) : null}

      {confirmOpen && amountValidation.ok ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <button
            type="button"
            aria-label={t("editAmount")}
            className="absolute inset-0 h-full w-full bg-black/50"
            disabled={isSaving}
            onClick={() => setConfirmOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("pay")}
            className="relative w-full max-w-[640px] space-y-4 rounded-t-2xl bg-background p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
          >
            <p className="text-lg leading-relaxed">
              {t("confirmPayLine", {
                seller: sellerName,
                amount: formatKyats(amountValidation.amountKs),
                remaining: formatKyats(totalRemaining - amountValidation.amountKs),
              })}
            </p>
            {previewText ? (
              <p className="text-base leading-relaxed text-muted-foreground">{previewText}</p>
            ) : null}
            <Button
              type="button"
              className="h-14 w-full text-lg"
              disabled={isSaving}
              onClick={() => void handleConfirmPay()}
            >
              <HandCoins className="mr-2 size-5" aria-hidden="true" />
              {t("pay")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-14 w-full text-lg"
              disabled={isSaving}
              onClick={() => setConfirmOpen(false)}
            >
              {t("editAmount")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
