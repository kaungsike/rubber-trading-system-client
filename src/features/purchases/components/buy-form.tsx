"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  HandCoins,
  Home,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRubberTypes, useSellers } from "@/hooks/use-master-data";
import { useTodayPrices } from "@/features/prices";
import { useSellerSummary } from "@/features/sellers/hooks";
import { apiFieldErrors } from "@/lib/form-errors";
import { formatKyats, formatLb } from "@/lib/format";
import { sellersApi } from "@/lib/master-data-api";
import { todayInYangon } from "@/lib/date";
import { useWarnBeforeLeaving } from "@/lib/use-warn-before-leaving";

import {
  buildPurchasePayload,
  computeBuyTotals,
  derivePaidKs,
  ensureBuyCard,
  formatConfirmationValues,
  hasPriceToday,
  mapBuyApiError,
  recentSellerIds,
  remainingKs,
  removeBuyCard,
  sanitizeWeightInput,
  sortByNameAZ,
  validateBuyForm,
  validatePartialPayment,
  withCardWeight,
  type BuyApiErrorMapping,
  type BuyCard,
  type PaymentMode,
} from "../buy";
import { useCreatePurchase, usePurchases } from "../hooks";
import type { Purchase } from "../types";
import {
  resolveSuccessPrintSize,
  storeVoucherSize,
} from "../voucher-print-size";

export function BuyForm() {
  const t = useTranslations("buy");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const queryClient = useQueryClient();

  const today = useMemo(() => todayInYangon(), []);
  const [sellerId, setSellerId] = useState<number | null>(null);
  const [cards, setCards] = useState<BuyCard[]>([]);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("full");
  const [partialInput, setPartialInput] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [apiErrors, setApiErrors] = useState<BuyApiErrorMapping | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [newSellerOpen, setNewSellerOpen] = useState(false);
  const [newSellerName, setNewSellerName] = useState("");
  const [newSellerPhone, setNewSellerPhone] = useState("");
  const [newSellerError, setNewSellerError] = useState<string | null>(null);
  const [creatingSeller, setCreatingSeller] = useState(false);
  const [created, setCreated] = useState<Purchase | null>(null);

  const createPurchase = useCreatePurchase();
  const isSaving = createPurchase.isPending;

  const sellersQuery = useSellers({ is_active: true, per_page: 100 });
  const recentPurchasesQuery = usePurchases({ per_page: 50 });
  const rubberTypesQuery = useRubberTypes({ is_active: true, per_page: 100 });
  const { pricesByType, isPending: pricesPending } = useTodayPrices();
  const sellerSummaryQuery = useSellerSummary(sellerId ?? "", sellerId !== null);

  const sellers = useMemo(
    () => sortByNameAZ(sellersQuery.data?.items ?? []),
    [sellersQuery.data],
  );
  const selectedSeller = sellers.find((s) => Number(s.id) === sellerId) ?? null;
  const outstandingKs = sellerSummaryQuery.data?.outstanding_balance ?? 0;

  const recentChips = useMemo(() => {
    const recentIds = recentSellerIds(recentPurchasesQuery.data?.items ?? []);
    const byId = new Map(sellers.map((s) => [String(s.id), s]));
    const fromRecent = recentIds
      .map((id) => byId.get(id))
      .filter((s): s is (typeof sellers)[number] => Boolean(s))
      .slice(0, 3);
    return fromRecent.length > 0 ? fromRecent : sellers.slice(0, 3);
  }, [recentPurchasesQuery.data, sellers]);

  const typeInfos = useMemo(() => {
    return (rubberTypesQuery.data?.items ?? []).map((type) => {
      const item = pricesByType.get(String(type.id));
      const pricedToday = hasPriceToday(item, today);
      return {
        id: String(type.id),
        code: type.code,
        name:
          (locale === "my" ? type.name_my || type.name_en : type.name_en) ||
          type.code,
        pricePerLb: pricedToday ? (item?.price_per_lb ?? null) : null,
        hasPriceToday: pricedToday,
      };
    });
  }, [rubberTypesQuery.data, pricesByType, today, locale]);

  const pricedTypes = typeInfos.filter((type) => type.hasPriceToday);
  const missingTypes = typeInfos.filter((type) => !type.hasPriceToday);

  const priceByTypeId = new Map<string, number>();
  for (const type of pricedTypes) {
    if (type.pricePerLb !== null) priceByTypeId.set(type.id, type.pricePerLb);
  }

  const totals = computeBuyTotals(cards, priceByTypeId);
  const partial = validatePartialPayment(partialInput, totals.totalKs);
  const paidKs = derivePaidKs(paymentMode, partial.paidKs, totals.totalKs);
  const remaining = remainingKs(totals.totalKs, paidKs);

  const validation = validateBuyForm({
    sellerId,
    cards,
    paymentMode,
    partialInput,
    totalKs: totals.totalKs,
    date,
    today,
  });

  const isDirty =
    sellerId !== null ||
    cards.length > 0 ||
    note.trim() !== "" ||
    date !== today;
  useWarnBeforeLeaving(isDirty && !created);

  const sellerError =
    apiErrors?.seller ??
    (showErrors && validation.seller ? t("validationSeller") : null);
  const paymentError =
    apiErrors?.payment ??
    (showErrors && validation.payment
      ? partial.error === "tooLarge"
        ? t("validationPartialRange")
        : partial.error === "notPositive"
          ? t("validationPartialRange")
          : t("validationPartialEmpty")
      : null);
  const dateError =
    apiErrors?.date ??
    (showErrors && validation.date ? t("validationDate") : null);
  const itemsError =
    apiErrors?.items ??
    (showErrors && validation.items ? t("validationItems") : null);
  const hasWeightError = (id: string) =>
    Boolean(apiErrors?.weightByTypeId[id]) ||
    (showErrors && Boolean(validation.weightByTypeId[id]));

  const summaryMessages = useMemo(() => {
    const messages: string[] = [];
    const push = (value: string | null | undefined) => {
      if (value && !messages.includes(value)) messages.push(value);
    };
    push(sellerError);
    push(itemsError);
    if (cards.some((card) => hasWeightError(card.rubberTypeId))) {
      push(t("validationWeight"));
    }
    push(paymentError);
    push(dateError);
    push(apiErrors?.note ?? null);
    return messages;
    // hasWeightError reads showErrors/apiErrors/validation from this render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellerError, itemsError, paymentError, dateError, apiErrors, cards, showErrors, validation, t]);

  function displayTypeName(typeId: string): string {
    return typeInfos.find((type) => type.id === typeId)?.name ?? typeId;
  }

  function handleBack() {
    if (isDirty && !created) {
      setLeaveOpen(true);
    } else {
      router.push("/purchases");
    }
  }

  function handleAddCard(typeId: string) {
    setCards((prev) => ensureBuyCard(prev, typeId));
    requestAnimationFrame(() => {
      const input = document.getElementById(`buy-weight-${typeId}`);
      input?.scrollIntoView({ block: "center" });
      input?.focus();
    });
  }

  async function handleCreateSeller() {
    if (creatingSeller) return;
    if (!newSellerName.trim()) {
      setNewSellerError(t("sellerNameRequired"));
      return;
    }
    setCreatingSeller(true);
    setNewSellerError(null);
    try {
      const createdSeller = await sellersApi
        .create({
          name: newSellerName.trim(),
          phone: newSellerPhone.trim() || null,
        })
        .then((response) => response.data);
      await queryClient.invalidateQueries({ queryKey: ["sellers"] });
      setSellerId(Number(createdSeller.id));
      setNewSellerOpen(false);
      setNewSellerName("");
      setNewSellerPhone("");
    } catch (error) {
      const fields = apiFieldErrors(error);
      setNewSellerError(
        fields.name ? t("sellerNameRequired") : t("newSellerFailed"),
      );
    } finally {
      setCreatingSeller(false);
    }
  }

  function handleSaveAttempt() {
    if (isSaving) return;
    const current = validateBuyForm({
      sellerId,
      cards,
      paymentMode,
      partialInput,
      totalKs: totals.totalKs,
      date,
      today,
    });
    if (!current.valid) {
      setShowErrors(true);
      setApiErrors(null);
      return;
    }
    setShowErrors(false);
    setApiErrors(null);
    setConfirmOpen(true);
  }

  async function handleConfirmSave() {
    if (isSaving || sellerId === null) return;
    try {
      const payload = buildPurchasePayload({
        sellerId,
        date,
        note,
        cards,
        priceByTypeId,
        paymentMode,
        partialInput,
        totalKs: totals.totalKs,
      });
      const purchase = await createPurchase.mutateAsync(payload);
      setConfirmOpen(false);
      setCreated(purchase);
    } catch (error) {
      setConfirmOpen(false);
      setShowErrors(true);
      setApiErrors(
        mapBuyApiError(
          error,
          {
            seller: t("apiSeller"),
            items: t("apiItems"),
            weight: t("validationWeight"),
            payment: t("apiPayment"),
            date: t("apiDate"),
            note: t("apiItems"),
          },
          cards,
        ),
      );
    }
  }

  function handleBuyAgain() {
    setCards([]);
    setPaymentMode("full");
    setPartialInput("");
    setNote("");
    setDate(today);
    setShowErrors(false);
    setApiErrors(null);
    setCreated(null);
  }

  if (created) {
    return (
      <BuySuccessScreen
        purchase={created}
        sellerName={created.seller?.name ?? selectedSeller?.name ?? ""}
        onPrint={() => {
          storeVoucherSize(resolveSuccessPrintSize());
          router.push(`/purchases/${created.id}/print`);
        }}
        onBuyAgain={handleBuyAgain}
        onPayRemaining={() => router.push(`/pay-sellers/${created.seller_id}`)}
        onHome={() => router.push("/")}
      />
    );
  }

  const paymentOptions: { value: PaymentMode; label: string }[] = [
    { value: "full", label: t("payFull") },
    { value: "partial", label: t("payPartial") },
    { value: "none", label: t("payNone") },
  ];

  return (
    <div className="mx-auto w-full max-w-[640px] space-y-6 px-4 pb-56 pt-4">
      <header className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          className="h-12 w-12 shrink-0"
          aria-label={tCommon("back")}
          onClick={handleBack}
        >
          <ArrowLeft className="size-6" aria-hidden="true" />
        </Button>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
      </header>

      <section aria-label={t("sellerSection")}>
        <h2 className="mb-3 text-xl font-bold">{t("sellerSection")}</h2>
        <Label htmlFor="buy-seller" className="sr-only">
          {t("selectSeller")}
        </Label>
        <select
          id="buy-seller"
          className="h-14 w-full rounded-md border border-input bg-background px-3 text-lg"
          value={sellerId === null ? "" : String(sellerId)}
          onChange={(event) => {
            const value = event.target.value;
            setSellerId(value === "" ? null : Number(value));
          }}
          aria-invalid={sellerError ? "true" : undefined}
          aria-describedby={sellerError ? "buy-seller-error" : undefined}
        >
          <option value="">{t("selectSeller")}</option>
          {sellers.map((seller) => (
            <option key={String(seller.id)} value={String(seller.id)}>
              {seller.name}
            </option>
          ))}
        </select>
        {sellerId !== null && outstandingKs > 0 ? (
          <p className="mt-2 font-semibold text-destructive">
            {t("sellerOwes", { amount: formatKyats(outstandingKs) })}
          </p>
        ) : null}
        {sellerError ? (
          <p id="buy-seller-error" role="alert" className="mt-2 text-destructive">
            {sellerError}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          {recentChips.map((seller) => (
            <Button
              key={String(seller.id)}
              type="button"
              variant={sellerId === Number(seller.id) ? "default" : "outline"}
              className="h-12 rounded-full px-4 text-base"
              aria-pressed={sellerId === Number(seller.id)}
              onClick={() => setSellerId(Number(seller.id))}
            >
              {seller.name}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            className="h-12 rounded-full px-4 text-base"
            onClick={() => {
              setNewSellerError(null);
              setNewSellerOpen(true);
            }}
          >
            <Plus className="mr-1 size-5" aria-hidden="true" />
            {t("newSeller")}
          </Button>
        </div>
      </section>

      <section aria-label={t("rubberSection")}>
        <h2 className="mb-3 text-xl font-bold">{t("rubberSection")}</h2>
        {itemsError ? (
          <p role="alert" className="mb-3 text-destructive">
            {itemsError}
          </p>
        ) : null}

        {pricesPending ? (
          <p className="text-muted-foreground">{t("loadingTypes")}</p>
        ) : (
          <div className="space-y-2">
            {pricedTypes.map((type) => (
              <Button
                key={type.id}
                type="button"
                variant="outline"
                className="h-14 w-full justify-between px-4"
                onClick={() => handleAddCard(type.id)}
              >
                <span className="min-w-0 text-left">
                  <span className="block truncate text-base font-semibold">
                    {type.name}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {type.code}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-green-700">
                  {t("pricePerLb", {
                    price: formatKyats(type.pricePerLb ?? 0),
                  })}
                </span>
              </Button>
            ))}
          </div>
        )}

        <div className="mt-4 space-y-3">
          {cards.map((card) => {
            const line =
              totals.lines.find((l) => l.rubberTypeId === card.rubberTypeId) ??
              null;
            const price = priceByTypeId.get(card.rubberTypeId) ?? 0;
            const weightError = hasWeightError(card.rubberTypeId);
            return (
              <Card key={card.rubberTypeId}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-lg font-semibold">
                        {displayTypeName(card.rubberTypeId)}
                      </p>
                      <p className="text-sm font-medium text-green-700">
                        {t("pricePerLb", { price: formatKyats(price) })}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 shrink-0 text-destructive"
                      onClick={() =>
                        setCards((prev) => removeBuyCard(prev, card.rubberTypeId))
                      }
                    >
                      <Trash2 className="mr-1 size-4" aria-hidden="true" />
                      {t("removeCard")}
                    </Button>
                  </div>
                  <div>
                    <Label
                      htmlFor={`buy-weight-${card.rubberTypeId}`}
                      className="mb-1 block text-base font-medium"
                    >
                      {t("weightLabel")}
                    </Label>
                    <div className="relative">
                      <Input
                        id={`buy-weight-${card.rubberTypeId}`}
                        type="text"
                        inputMode="decimal"
                        className="h-14 pr-12 text-xl"
                        value={card.weight}
                        placeholder="0.00"
                        aria-invalid={weightError ? "true" : undefined}
                        aria-describedby={
                          weightError
                            ? `buy-weight-error-${card.rubberTypeId}`
                            : undefined
                        }
                        onChange={(event) =>
                          setCards((prev) =>
                            withCardWeight(
                              prev,
                              card.rubberTypeId,
                              sanitizeWeightInput(event.target.value),
                            ),
                          )
                        }
                      />
                      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-lg text-muted-foreground">
                        lb
                      </span>
                    </div>
                    {weightError ? (
                      <p
                        id={`buy-weight-error-${card.rubberTypeId}`}
                        role="alert"
                        className="mt-1 text-destructive"
                      >
                        {t("validationWeight")}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-right text-lg font-bold text-green-700">
                    {formatKyats(line?.lineKs ?? 0)}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {!pricesPending && missingTypes.length > 0 ? (
          <div className="mt-4 space-y-2">
            {missingTypes.map((type) => (
              <div
                key={type.id}
                aria-disabled="true"
                className="flex h-14 items-center justify-between gap-3 rounded-md border px-4 text-muted-foreground"
              >
                <span className="min-w-0 truncate">{type.name}</span>
                <span className="flex shrink-0 items-center gap-2 text-sm">
                  {t("noPriceToday")}
                </span>
              </div>
            ))}
            <Link
              href="/prices"
              className="inline-flex h-11 items-center font-semibold text-primary underline"
            >
              {t("setPricesLink")}
            </Link>
          </div>
        ) : null}
      </section>

      <section aria-label={t("totalTitle")}>
        <Card>
          <CardContent className="space-y-2 p-4">
            <h2 className="text-xl font-bold">{t("totalTitle")}</h2>
            <div className="flex items-center justify-between text-lg">
              <span>{t("totalWeight")}</span>
              <span className="font-bold">{formatLb(totals.totalWeight)}</span>
            </div>
            <div className="flex items-center justify-between text-lg">
              <span>{t("totalAmount")}</span>
              <span className="font-bold">{formatKyats(totals.totalKs)}</span>
            </div>
          </CardContent>
        </Card>
      </section>

      <section aria-label={t("paymentSection")}>
        <h2 className="mb-3 text-xl font-bold">{t("paymentSection")}</h2>
        <div role="radiogroup" aria-label={t("paymentSection")} className="grid gap-2">
          {paymentOptions.map((option) => (
            <Button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={paymentMode === option.value}
              variant={paymentMode === option.value ? "default" : "outline"}
              className="h-14 justify-start px-4 text-lg"
              onClick={() => setPaymentMode(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>

        {paymentMode === "partial" ? (
          <div className="mt-3">
            <Label htmlFor="buy-partial" className="mb-1 block text-base font-medium">
              {t("partialAmount")}
            </Label>
            <Input
              id="buy-partial"
              type="text"
              inputMode="numeric"
              className="h-14 text-xl"
              value={partialInput}
              onChange={(event) =>
                setPartialInput(event.target.value.replace(/[^\d,]/g, ""))
              }
              aria-invalid={paymentError ? "true" : undefined}
              aria-describedby={paymentError ? "buy-partial-error" : undefined}
            />
            {paymentError ? (
              <p id="buy-partial-error" role="alert" className="mt-1 text-destructive">
                {paymentError}
              </p>
            ) : null}
          </div>
        ) : null}

        <p
          className={`mt-2 font-semibold ${
            remaining > 0 ? "text-destructive" : "text-green-700"
          }`}
        >
          {t("remaining", { amount: formatKyats(remaining) })}
        </p>
      </section>

      <section>
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full justify-between px-4 text-lg"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((prev) => !prev)}
        >
          {t("more")}
          <ChevronDown
            className={`size-5 transition-transform ${moreOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </Button>
        {moreOpen ? (
          <div className="mt-3 space-y-3">
            <div>
              <Label htmlFor="buy-date" className="mb-1 block text-base font-medium">
                {t("date")}
              </Label>
              <Input
                id="buy-date"
                type="date"
                className="h-12 text-lg"
                value={date}
                max={today}
                aria-invalid={dateError ? "true" : undefined}
                aria-describedby={dateError ? "buy-date-error" : undefined}
                onChange={(event) => setDate(event.target.value)}
              />
              {dateError ? (
                <p id="buy-date-error" role="alert" className="mt-1 text-destructive">
                  {dateError}
                </p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="buy-note" className="mb-1 block text-base font-medium">
                {t("note")}
              </Label>
              <Input
                id="buy-note"
                type="text"
                className="h-12 text-lg"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          </div>
        ) : null}
      </section>

      <div className="fixed inset-x-0 bottom-16 z-40 border-t bg-background/95 backdrop-blur lg:bottom-0">
        <div className="mx-auto w-full max-w-[640px] space-y-2 p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          {summaryMessages.length > 0 ? (
            <ul
              aria-label={t("saveAndPrint")}
              className="list-disc space-y-1 pl-5 text-destructive"
            >
              {summaryMessages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
          {apiErrors?.generic ? (
            <div className="flex items-center gap-2">
              <p role="alert" className="flex-1 font-medium text-destructive">
                {t("saveFailed")}
              </p>
              <Button
                type="button"
                variant="outline"
                className="h-11 shrink-0"
                onClick={handleSaveAttempt}
              >
                {tCommon("retry")}
              </Button>
            </div>
          ) : null}
          <Button
            type="button"
            className="h-14 w-full text-lg"
            disabled={isSaving}
            onClick={handleSaveAttempt}
          >
            {isSaving ? t("saving") : t("saveAndPrint")}
          </Button>
        </div>
      </div>

      {confirmOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <button
            type="button"
            aria-label={t("confirmEdit")}
            className="absolute inset-0 h-full w-full bg-black/50"
            disabled={isSaving}
            onClick={() => setConfirmOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("confirmSave")}
            className="relative w-full max-w-[640px] space-y-4 rounded-t-2xl bg-background p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
          >
            <p className="text-lg leading-relaxed">
              {t(
                "confirmSummary",
                formatConfirmationValues({
                  sellerName: selectedSeller?.name ?? "",
                  totalWeight: totals.totalWeight,
                  totalKs: totals.totalKs,
                  paidKs,
                }),
              )}
            </p>
            <Button
              type="button"
              className="h-14 w-full text-lg"
              disabled={isSaving}
              onClick={() => void handleConfirmSave()}
            >
              {isSaving ? t("saving") : t("confirmSave")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-14 w-full text-lg"
              disabled={isSaving}
              onClick={() => setConfirmOpen(false)}
            >
              {t("confirmEdit")}
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog open={newSellerOpen} onOpenChange={setNewSellerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("newSellerTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="buy-new-seller-name" className="mb-1 block text-base font-medium">
                {t("sellerName")}
              </Label>
              <Input
                id="buy-new-seller-name"
                type="text"
                className="h-12 text-lg"
                value={newSellerName}
                aria-invalid={newSellerError ? "true" : undefined}
                aria-describedby={newSellerError ? "buy-new-seller-error" : undefined}
                onChange={(event) => setNewSellerName(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="buy-new-seller-phone" className="mb-1 block text-base font-medium">
                {t("sellerPhone")}
              </Label>
              <Input
                id="buy-new-seller-phone"
                type="text"
                inputMode="tel"
                className="h-12 text-lg"
                value={newSellerPhone}
                onChange={(event) => setNewSellerPhone(event.target.value)}
              />
            </div>
            {newSellerError ? (
              <p id="buy-new-seller-error" role="alert" className="text-destructive">
                {newSellerError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-12"
              disabled={creatingSeller}
              onClick={() => setNewSellerOpen(false)}
            >
              {tCommon("cancel")}
            </Button>
            <Button
              type="button"
              className="h-12"
              disabled={creatingSeller}
              onClick={() => void handleCreateSeller()}
            >
              {t("createSeller")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title={t("leaveTitle")}
        confirmLabel={t("leaveConfirm")}
        destructive
        onConfirm={() => {
          setLeaveOpen(false);
          router.push("/purchases");
        }}
      />
    </div>
  );
}

function BuySuccessScreen({
  purchase,
  sellerName,
  onPrint,
  onBuyAgain,
  onPayRemaining,
  onHome,
}: {
  purchase: Purchase;
  sellerName: string;
  onPrint: () => void;
  onBuyAgain: () => void;
  onPayRemaining: () => void;
  onHome: () => void;
}) {
  const t = useTranslations("buy");

  const rows: { label: string; value: string; remaining?: boolean }[] = [
    { label: t("voucherNo"), value: purchase.voucher_no },
    { label: t("seller"), value: sellerName || "—" },
    { label: t("total"), value: formatKyats(purchase.total_amount) },
    { label: t("paid"), value: formatKyats(purchase.paid_amount) },
    {
      label: t("remainingLabel"),
      value: formatKyats(purchase.balance),
      remaining: purchase.balance > 0,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[640px] space-y-6 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <CheckCircle2 className="size-16 text-green-600" aria-hidden="true" />
        <h1 className="text-3xl font-bold">{t("successTitle")}</h1>
      </div>

      <Card>
        <CardContent className="space-y-2 p-4 text-lg">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{row.label}</span>
              <span
                className={`font-bold ${row.remaining ? "text-destructive" : ""}`}
              >
                {row.value}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <Button type="button" className="h-14 w-full text-lg" onClick={onPrint}>
          <Printer className="mr-2 size-5" aria-hidden="true" />
          {t("printVoucher")}
        </Button>
          {purchase.balance > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="h-14 w-full text-lg"
              onClick={onPayRemaining}
            >
              <HandCoins className="mr-2 size-5" aria-hidden="true" />
              {t("payRemaining")}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="h-14 w-full text-lg"
            onClick={onBuyAgain}
          >
          <RotateCcw className="mr-2 size-5" aria-hidden="true" />
          {t("buyAgainSameSeller")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-14 w-full text-lg"
          onClick={onHome}
        >
          <Home className="mr-2 size-5" aria-hidden="true" />
          {t("home")}
        </Button>
      </div>
    </div>
  );
}
