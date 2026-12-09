"use client";

/* eslint-disable react-hooks/incompatible-library -- react-hook-form watch() drives live totals */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useDailyPriceGrid, useRubberTypes } from "@/hooks/use-master-data";
import { useTodayPrices } from "@/features/prices";
import { formatKyats, formatLb } from "@/lib/format";
import { todayInYangon } from "@/lib/date";
import {
  parseMoneyInput,
  parseWeightInput,
  roundHalfUp,
  sumLineTotals,
  sumWeights,
} from "@/lib/money";
import { useWarnBeforeLeaving } from "@/lib/use-warn-before-leaving";

import { purchasesApi } from "../api";
import { apiErrorCode, applyPurchaseApiErrors } from "../form-errors";
import {
  useCreatePurchase,
  useUpdatePurchase,
} from "../hooks";
import {
  expenseCategoryValue,
  paymentMethodValue,
  purchaseFormSchema,
  type PurchaseFormValues,
  type ValidationMessages,
} from "../schemas";
import type {
  CreatePurchaseInput,
  Purchase,
  UpdatePurchaseInput,
} from "../types";

import { SellerCombobox } from "./seller-combobox";

type PurchaseFormProps = {
  mode: "create" | "edit";
  purchase?: Purchase;
  lockedReasons?: string[];
};

type BlockedReason = { title: string; details: string[] };

const EMPTY_ITEM: PurchaseFormValues["items"][number] = {
  rubberTypeId: 0,
  weightInLb: "",
  pricePerLb: "",
};

export function PurchaseForm({
  mode,
  purchase,
  lockedReasons = [],
}: PurchaseFormProps) {
  const t = useTranslations("purchases");
  const tCommon = useTranslations("common");
  const tValidation = useTranslations("validation");
  const tExpenses = useTranslations("expenses");
  const tPayments = useTranslations("payments");
  const router = useRouter();

  const messages = useMemo<ValidationMessages>(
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
  const schema = useMemo(() => purchaseFormSchema(messages), [messages]);

  const form = useForm<PurchaseFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      sellerId: purchase?.seller_id ? Number(purchase.seller_id) : 0,
      purchaseDate: purchase?.purchase_date ?? todayInYangon(),
      note: purchase?.note ?? "",
      items:
        purchase?.items?.map((item) => ({
          rubberTypeId: Number(item.rubber_type_id),
          weightInLb: item.weight_in_lb,
          pricePerLb: String(item.price_per_lb),
        })) ?? [{ ...EMPTY_ITEM }],
      initialPayment: {
        enabled: false,
        amount: "",
        method: "cash",
        reference: "",
        note: "",
      },
      costs: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });
  const costFields = useFieldArray({ control: form.control, name: "costs" });

  const purchaseDate = form.watch("purchaseDate");
  const items = form.watch("items");
  const initialPayment = form.watch("initialPayment");
  const costs = form.watch("costs");
  const isDirty = form.formState.isDirty;

  const { missingTypes } = useTodayPrices();
  const missingTypeIds = new Set(missingTypes.map((m) => m.id));

  const priceGrid = useDailyPriceGrid(purchaseDate);
  const rubberTypes = useRubberTypes({ is_active: true, per_page: 100 });

  const priceByType = useMemo(() => {
    const map = new Map<string, number>();

    priceGrid.data?.items.forEach((cell) => {
      if (cell.price_per_lb !== null) {
        map.set(String(cell.rubber_type_id), cell.price_per_lb);
      }
    });

    return map;
  }, [priceGrid.data]);

  const manualPrice = useRef<Record<number, boolean>>({});
  const itemTypeKey = items.map((item) => item.rubberTypeId).join(",");

  useEffect(() => {
    if (mode === "edit" || priceGrid.data === undefined) {
      return;
    }

    items.forEach((item, index) => {
      if (item.rubberTypeId && !manualPrice.current[index]) {
        const price = priceByType.get(String(item.rubberTypeId));

        if (price !== undefined) {
          form.setValue(`items.${index}.pricePerLb`, String(price), {
            shouldDirty: false,
          });
        }
      }
    });
    // The joined type key covers item changes without retriggering on price edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priceByType, itemTypeKey, mode, purchaseDate]);

  useEffect(() => {
    manualPrice.current = {};
  }, [purchaseDate]);

  useWarnBeforeLeaving(isDirty);

  const lineAmounts = items.map((item) => {
    const weight = parseWeightInput(item.weightInLb);
    const price = parseMoneyInput(item.pricePerLb);

    return weight && price !== null ? roundHalfUp(weight, price) : 0;
  });
  const totalAmount = sumLineTotals(lineAmounts);
  const totalWeight = sumWeights(
    items.map((item) => parseWeightInput(item.weightInLb) ?? "0.00"),
  );

  const [blockedReason, setBlockedReason] = useState<BlockedReason | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const createPurchase = useCreatePurchase();
  const updatePurchase = useUpdatePurchase(purchase?.id ?? "");
  const isSaving = createPurchase.isPending || updatePurchase.isPending;
  const isCoreLocked = lockedReasons.length > 0;

  function changeRubberType(index: number, value: string) {
    const id = Number(value);

    manualPrice.current[index] = false;
    form.setValue(`items.${index}.rubberTypeId`, id, { shouldDirty: true });
    form.setValue(`items.${index}.pricePerLb`, priceByType.get(value)?.toString() ?? "", {
      shouldDirty: true,
    });
  }

  function focusCell(selector: string) {
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(selector)
        ?.focus();
    });
  }

  function handleItemEnter(
    event: React.KeyboardEvent<HTMLInputElement>,
    index: number,
    field: "weight" | "price",
  ) {
    if (event.key !== "Enter") {
      return;
    }

    event.preventDefault();

    if (field === "weight") {
      focusCell(`[data-purchase-cell="${index}-price"]`);
      return;
    }

    if (index === fields.length - 1) {
      append({ ...EMPTY_ITEM });
      focusCell(`[data-purchase-cell="${index + 1}-weight"]`);
      return;
    }

    focusCell(`[data-purchase-cell="${index + 1}-weight"]`);
  }

  function reasonFromError(error: unknown): BlockedReason {
    const code = apiErrorCode(error);

    if (code === "document_has_payments") {
      return { title: t("reasonTitle"), details: [t("reasonPayments")] };
    }

    if (code === "purchase_in_use") {
      return { title: t("reasonTitle"), details: [t("reasonStock")] };
    }

    if (code === "invalid_state") {
      return { title: t("reasonTitle"), details: [t("reasonYear")] };
    }

    if (code === "forbidden") {
      return { title: t("reasonTitle"), details: [t("accessDenied")] };
    }

    return { title: t("reasonTitle"), details: [t("reasonUnknown")] };
  }

  function handleApiError(error: unknown) {
    applyPurchaseApiErrors(error, (name, message) => {
      form.setError(name as Parameters<typeof form.setError>[0], {
        type: "api",
        message,
      });
    });
    setBlockedReason(reasonFromError(error));
  }

  async function onSubmit(values: PurchaseFormValues) {
    setBlockedReason(null);

    const itemInputs = values.items.map((item) => ({
      rubber_type_id: item.rubberTypeId,
      weight_in_lb: parseWeightInput(item.weightInLb) ?? item.weightInLb,
      price_per_lb: parseMoneyInput(item.pricePerLb) ?? 0,
    }));

    try {
      if (mode === "create") {
        const body: CreatePurchaseInput = {
          seller_id: values.sellerId,
          purchase_date: values.purchaseDate,
          note: values.note.trim() || null,
          items: itemInputs,
        };

        if (values.initialPayment.enabled) {
          body.initial_payment = {
            payment_date: values.purchaseDate,
            amount: parseMoneyInput(values.initialPayment.amount) ?? 0,
            method: paymentMethodValue(values.initialPayment.method),
            reference: values.initialPayment.reference.trim() || null,
            note: values.initialPayment.note.trim() || null,
          };
        }

        const created = await createPurchase.mutateAsync(body);

        const failedCosts: unknown[] = [];

        for (const cost of values.costs) {
          try {
            await purchasesApi.expenses.create(created.id, {
              expense_date: values.purchaseDate,
              category: expenseCategoryValue(cost.category),
              amount: parseMoneyInput(cost.amount) ?? 0,
              note: cost.note.trim() || null,
            });
          } catch (error) {
            failedCosts.push(error);
          }
        }

        if (failedCosts.length > 0) {
          toast.warning(t("costSaveFailed"));
        }

        toast.success(t("saved"));
        router.push(`/purchases/${created.id}`);
        return;
      }

      const originalItems = purchase?.items ?? [];
      const coreChanged =
        values.sellerId !== Number(purchase?.seller_id ?? 0) ||
        values.purchaseDate !== purchase?.purchase_date ||
        itemInputs.length !== originalItems.length ||
        itemInputs.some((item, index) => {
          const original = originalItems[index];

          return (
            original === undefined ||
            Number(item.rubber_type_id) !== Number(original.rubber_type_id) ||
            Number(item.weight_in_lb) !== Number(original.weight_in_lb) ||
            Number(item.price_per_lb) !== Number(original.price_per_lb)
          );
        });

      const body: UpdatePurchaseInput = { note: values.note.trim() };

      if (coreChanged && !isCoreLocked) {
        body.seller_id = values.sellerId;
        body.purchase_date = values.purchaseDate;
        body.items = itemInputs;
      }

      await updatePurchase.mutateAsync(body);
      toast.success(t("updated"));
      router.push(`/purchases/${purchase?.id}`);
    } catch (error) {
      handleApiError(error);
    }
  }

  function leavePage() {
    setLeaveOpen(false);
    router.push(mode === "create" ? "/purchases" : `/purchases/${purchase?.id}`);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={mode === "create" ? t("new") : t("edit")}
        description={t("description")}
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => (isDirty ? setLeaveOpen(true) : leavePage())}
          >
            <ArrowLeft aria-hidden="true" />
            {t("backToList")}
          </Button>
        }
      />

      {blockedReason ? (
        <div
          role="alert"
          className="rounded-md border border-destructive bg-destructive/5 p-4 text-sm"
        >
          <p className="font-medium">{blockedReason.title}</p>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">
            {blockedReason.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {isCoreLocked ? (
        <div
          role="status"
          className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <ul className="list-disc pl-5">
            {lockedReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <p className="mt-1">{t("editNoteOnly")}</p>
        </div>
      ) : null}

      {isDirty ? (
        <p className="text-xs text-muted-foreground" role="status">
          {tCommon("unsaved")}
        </p>
      ) : null}

      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("title")}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField
                control={form.control}
                name="sellerId"
                render={({ field, fieldState }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>{t("seller")}</FormLabel>
                    <FormControl>
                      <SellerCombobox
                        value={field.value || null}
                        onChange={(seller) =>
                          field.onChange(seller ? Number(seller.id) : 0)
                        }
                        disabled={isSaving || isCoreLocked}
                        invalid={Boolean(fieldState.error)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="purchaseDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("date")}</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        {...field}
                        disabled={isSaving || isCoreLocked}
                        aria-label={t("date")}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="note"
                render={({ field }) => (
                  <FormItem className="sm:col-span-3">
                    <FormLabel>{t("note")}</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={2} disabled={isSaving} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle className="text-base">{t("items")}</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving || isCoreLocked || fields.length >= 50}
                onClick={() => append({ ...EMPTY_ITEM })}
              >
                <Plus aria-hidden="true" />
                {t("addItem")}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">{t("addRowHint")}</p>

              <div className="space-y-4">
                {fields.map((field, index) => {
                  const weight = parseWeightInput(items[index]?.weightInLb ?? "");
                  const price = parseMoneyInput(items[index]?.pricePerLb ?? "");
                  const lineTotal =
                    weight && price !== null ? roundHalfUp(weight, price) : 0;
                  const rubberTypeId = String(items[index]?.rubberTypeId);
                  const noPrice =
                    rubberTypeId &&
                    missingTypeIds.has(rubberTypeId) &&
                    !items[index]?.pricePerLb;
                  // Missing-priced types cannot be selected (their option is
                  // disabled), so also show the prices link while no type is
                  // chosen yet and some types are missing today's price.
                  const showMissingPriceLink =
                    noPrice ||
                    (!items[index]?.rubberTypeId &&
                      missingTypes.length > 0);

                  return (
                    <div
                      key={field.id}
                      className="grid gap-3 rounded-md border p-3 sm:grid-cols-12 sm:items-start"
                    >
                      <FormField
                        control={form.control}
                        name={`items.${index}.rubberTypeId`}
                        render={({ fieldState }) => (
                          <FormItem className="sm:col-span-4">
                            <FormLabel>{t("rubberType")}</FormLabel>
                            <Select
                              value={
                                items[index]?.rubberTypeId
                                  ? String(items[index].rubberTypeId)
                                  : ""
                              }
                              onValueChange={(value) => changeRubberType(index, value)}
                              disabled={isSaving || isCoreLocked}
                            >
                              <FormControl>
                                <SelectTrigger
                                  aria-label={`${t("rubberType")} ${index + 1}`}
                                  aria-invalid={Boolean(fieldState.error) || undefined}
                                >
                                  <SelectValue
                                    placeholder={t("rubberTypePlaceholder")}
                                  />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {(rubberTypes.data?.items ?? []).map((type) => {
                                  const isMissingPrice = missingTypeIds.has(String(type.id));
                                  return (
                                    <SelectItem
                                      key={type.id}
                                      value={String(type.id)}
                                      disabled={isMissingPrice}
                                    >
                                      {type.code} — {type.name_en}
                                      {isMissingPrice && " (ဈေးမထည့်ရ)"}
                                    </SelectItem>
                                  );
                                })}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`items.${index}.weightInLb`}
                        render={({ field, fieldState }) => (
                          <FormItem className="sm:col-span-2">
                            <FormLabel>{t("weightInLb")}</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                inputMode="decimal"
                                disabled={isSaving || isCoreLocked}
                                data-purchase-cell={`${index}-weight`}
                                aria-label={`${t("weightInLb")} ${index + 1}`}
                                aria-invalid={Boolean(fieldState.error) || undefined}
                                onKeyDown={(event) => handleItemEnter(event, index, "weight")}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`items.${index}.pricePerLb`}
                        render={({ field, fieldState }) => (
                          <FormItem className="sm:col-span-2">
                            <FormLabel>{t("pricePerLb")}</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                inputMode="numeric"
                                disabled={isSaving || isCoreLocked}
                                data-purchase-cell={`${index}-price`}
                                aria-label={`${t("pricePerLb")} ${index + 1}`}
                                aria-invalid={Boolean(fieldState.error) || undefined}
                                onChange={(event) => {
                                  manualPrice.current[index] = true;
                                  field.onChange(event);
                                }}
                                onKeyDown={(event) => handleItemEnter(event, index, "price")}
                              />
                            </FormControl>
                            {showMissingPriceLink ? (
                              <p className="text-xs text-destructive" role="alert">
                                <Link
                                  href="/prices"
                                  className="underline hover:no-underline"
                                >
                                  {t("noDailyPrice")}
                                </Link>
                              </p>
                            ) : null}
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="sm:col-span-2 sm:pt-6">
                        <p className="text-xs text-muted-foreground">
                          {t("amount")}
                        </p>
                        <p className="text-sm font-medium tabular-nums">
                          {formatKyats(lineTotal)}
                        </p>
                      </div>

                      <div className="sm:col-span-2 sm:pt-6 sm:text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isSaving || isCoreLocked || fields.length <= 1}
                          aria-label={`${t("removeItem")} ${index + 1}`}
                          title={t("removeItem")}
                          onClick={() => remove(index)}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <p className="text-sm text-muted-foreground">
                  {t("totalWeight")}: {formatLb(totalWeight)}
                </p>
                <p className="text-lg font-semibold tabular-nums">
                  {t("total")}: {formatKyats(totalAmount)}
                </p>
              </div>
            </CardContent>
          </Card>

          {mode === "create" ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t("initialPayment")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={initialPayment.enabled}
                      onChange={(event) =>
                        form.setValue("initialPayment.enabled", event.target.checked, {
                          shouldDirty: true,
                        })
                      }
                      disabled={isSaving}
                      className="size-4 accent-primary"
                    />
                    {t("addPayment")}
                  </label>

                  {initialPayment.enabled ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <FormField
                        control={form.control}
                        name="initialPayment.amount"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel>{t("paymentAmount")}</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                inputMode="numeric"
                                disabled={isSaving}
                                aria-invalid={Boolean(fieldState.error) || undefined}
                              />
                            </FormControl>
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              className="h-auto p-0"
                              onClick={() =>
                                form.setValue(
                                  "initialPayment.amount",
                                  String(totalAmount),
                                  { shouldDirty: true },
                                )
                              }
                            >
                              {t("payFullAmount")}
                            </Button>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="initialPayment.method"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t("paymentMethod")}</FormLabel>
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                              disabled={isSaving}
                            >
                              <FormControl>
                                <SelectTrigger aria-label={t("paymentMethod")}>
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="cash">
                                  {tPayments("methodLabels.cash")}
                                </SelectItem>
                                <SelectItem value="bank_transfer">
                                  {tPayments("methodLabels.bankTransfer")}
                                </SelectItem>
                                <SelectItem value="other">
                                  {tPayments("methodLabels.other")}
                                </SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="initialPayment.reference"
                        render={({ field, fieldState }) => (
                          <FormItem>
                            <FormLabel>{t("reference")}</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                disabled={isSaving}
                                aria-invalid={Boolean(fieldState.error) || undefined}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="initialPayment.note"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t("note")}</FormLabel>
                            <FormControl>
                              <Input {...field} disabled={isSaving} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-3">
                  <CardTitle className="text-base">{t("costs")}</CardTitle>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSaving}
                    onClick={() =>
                      costFields.append({
                        category: "transport",
                        amount: "",
                        note: "",
                      })
                    }
                  >
                    <Plus aria-hidden="true" />
                    {t("addCost")}
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs text-muted-foreground">
                    {t("costSavedLater")}
                  </p>
                  {costFields.fields.map((field, index) => (
                    <div
                      key={field.id}
                      className="grid gap-3 rounded-md border p-3 sm:grid-cols-12"
                    >
                      <FormField
                        control={form.control}
                        name={`costs.${index}.category`}
                        render={({ field: costField }) => (
                          <FormItem className="sm:col-span-3">
                            <FormLabel>{t("costCategory")}</FormLabel>
                            <Select
                              value={costField.value}
                              onValueChange={costField.onChange}
                              disabled={isSaving}
                            >
                              <FormControl>
                                <SelectTrigger
                                  aria-label={`${t("costCategory")} ${index + 1}`}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {(["transport", "labor", "loading", "other"] as const).map(
                                  (category) => (
                                    <SelectItem key={category} value={category}>
                                      {tExpenses(`categories.${category}`)}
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
                        name={`costs.${index}.amount`}
                        render={({ field: costField, fieldState }) => (
                          <FormItem className="sm:col-span-3">
                            <FormLabel>{t("costAmount")}</FormLabel>
                            <FormControl>
                              <Input
                                {...costField}
                                inputMode="numeric"
                                disabled={isSaving}
                                aria-invalid={Boolean(fieldState.error) || undefined}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name={`costs.${index}.note`}
                        render={({ field: costField, fieldState }) => (
                          <FormItem className="sm:col-span-5">
                            <FormLabel>{t("costNote")}</FormLabel>
                            <FormControl>
                              <Input
                                {...costField}
                                disabled={isSaving}
                                aria-invalid={Boolean(fieldState.error) || undefined}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="sm:col-span-1 sm:pt-6 sm:text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={isSaving}
                          aria-label={`${t("removeCost")} ${index + 1}`}
                          onClick={() => costFields.remove(index)}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {costs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("noCosts")}</p>
                  ) : null}
                </CardContent>
              </Card>
            </>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={isSaving} className="min-w-40">
              {isSaving ? t("submitting") : t("submit")}
            </Button>
          </div>
        </form>
      </Form>

      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title={tCommon("unsaved")}
        description={t("unsavedChanges")}
        confirmLabel={t("backToList")}
        destructive
        onConfirm={leavePage}
      />
    </div>
  );
}
