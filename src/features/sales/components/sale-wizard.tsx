"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Trash2,
} from "lucide-react";
import {
  useFieldArray,
  useForm,
  useWatch,
  type FieldPath,
} from "react-hook-form";
import { toast } from "sonner";

import { DateRangeFields } from "@/components/shared/date-range-fields";
import { HelpTip } from "@/components/shared/help-tip";
import { PageHeader } from "@/components/shared/page-header";
import { SummaryCard } from "@/components/shared/summary-cards";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useRubberTypes } from "@/hooks/use-master-data";
import {
  dateRangePreset,
  todayInYangon,
  type DatePreset,
} from "@/lib/date";
import type { ValidationMessages } from "@/lib/document-schemas";
import { apiErrorCode } from "@/lib/form-errors";
import { formatKyats, formatLb } from "@/lib/format";
import { parseMoneyInput } from "@/lib/money";
import { useWarnBeforeLeaving } from "@/lib/use-warn-before-leaving";

import {
  buildSaleCreateInput,
  buildSalePreviewInput,
  buildSaleUpdateInput,
  saleFormSchema,
  type SaleFormValues,
  type SaleUpdateFields,
} from "../schemas";
import {
  applySaleApiErrors,
} from "../form-errors";
import {
  computeSaleTotals,
} from "../profit";
import {
  linesFromPreview,
  setPriceForRubberType,
} from "../allocation";
import {
  useCreateSale,
  usePreviewSale,
  useSale,
  useStockLots,
  useUpdateSale,
} from "../hooks";
import type { Sale, SaleMode, StockLot } from "../types";

import { BuyerCombobox } from "./buyer-combobox";

type SaleWizardProps = {
  mode: "create" | "edit";
  saleId?: number | string;
};

const STEP_FIELDS: FieldPath<SaleFormValues>[][] = [
  ["buyerId", "saleDate", "note"],
  [
    "mode",
    "dateRange.from",
    "dateRange.to",
    "rubberTypeId",
    "manualLotIds",
    "sellPricePerLb",
  ],
  ["lines"],
  ["initialPayment", "costs"],
];

const API_PRESETS = ["today", "this_week", "this_month", "custom"] as const;
const EXPENSE_CATEGORIES = ["transport", "labor", "loading", "other"] as const;
const PAYMENT_METHODS = ["cash", "bank_transfer", "other"] as const;

function emptyValues(): SaleFormValues {
  const today = todayInYangon();

  return {
    buyerId: 0,
    saleDate: today,
    note: "",
    mode: "all_stock",
    dateRange: { preset: "today", from: today, to: today },
    rubberTypeId: null,
    manualLotIds: [],
    autoFill: true,
    sellPricePerLb: "",
    lines: [],
    initialPayment: {
      enabled: false,
      amount: "",
      method: "cash",
      reference: "",
      note: "",
    },
    costs: [],
  };
}

function valuesFromSale(sale: Sale): SaleFormValues {
  return {
    ...emptyValues(),
    buyerId: Number(sale.buyer_id),
    saleDate: sale.sale_date,
    note: sale.note ?? "",
    mode: "manual",
    autoFill: false,
    manualLotIds: (sale.items ?? []).map((item) => Number(item.purchase_item_id)),
    lines: (sale.items ?? []).map((item) => ({
      purchaseItemId: Number(item.purchase_item_id),
      rubberTypeId: Number(item.rubber_type_id),
      lotVoucherNo: item.lot?.voucher_no ?? undefined,
      purchaseDate: item.lot?.purchase_date ?? undefined,
      costPricePerLb: Number(item.lot?.price_per_lb ?? 0),
      remainingLb: item.lot?.remaining_lb ?? item.weight_out_lb,
      weightOutLb: item.weight_out_lb,
      weightSoldLb: item.weight_sold_lb,
      sellPricePerLb: String(item.sell_price_per_lb),
    })),
  };
}

export function SaleWizard({ mode: formMode, saleId }: SaleWizardProps) {
  const t = useTranslations("sales");
  const tCommon = useTranslations("common");
  const tPayments = useTranslations("payments");
  const tExpenses = useTranslations("expenses");
  const tValidation = useTranslations("validation");
  const tHelp = useTranslations("help");
  const router = useRouter();

  const [step, setStep] = useState(0);
  const [blockedReason, setBlockedReason] = useState<string | null>(null);
  const [lotSearch, setLotSearch] = useState("");
  const [lotTypeFilter, setLotTypeFilter] = useState("all");
  const [priceTypeId, setPriceTypeId] = useState("");
  const [priceForType, setPriceForType] = useState("");

  const validationMessages = useMemo<ValidationMessages>(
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
    () => saleFormSchema(validationMessages),
    [validationMessages],
  );

  const form = useForm<SaleFormValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues(),
  });

  useWarnBeforeLeaving(form.formState.isDirty);

  const { fields: costFields, append: appendCost, remove: removeCost } =
    useFieldArray({ control: form.control, name: "costs" });

  const saleQuery = useSale(saleId ?? 0, formMode === "edit" && saleId !== undefined);
  const isEditing = formMode === "edit";
  const sale = isEditing ? saleQuery.data : undefined;

  useEffect(() => {
    if (sale) {
      form.reset(valuesFromSale(sale));
    }
    // Reset only when the fetched document identity changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sale?.id]);

  const buyerId = useWatch({ control: form.control, name: "buyerId" });
  const saleDate = useWatch({ control: form.control, name: "saleDate" });
  const mode = useWatch({ control: form.control, name: "mode" });
  const dateRange = useWatch({ control: form.control, name: "dateRange" });
  const manualLotIds = useWatch({ control: form.control, name: "manualLotIds" });
  const lines = useWatch({ control: form.control, name: "lines" });
  const initialPayment = useWatch({
    control: form.control,
    name: "initialPayment",
  });
  const costs = useWatch({ control: form.control, name: "costs" });

  const rubberTypes = useRubberTypes({ is_active: true, per_page: 100 });
  const stockLots = useStockLots(
    {
      q: lotSearch.trim() || undefined,
      rubber_type_id:
        lotTypeFilter === "all" ? undefined : Number(lotTypeFilter),
      in_stock_only: true,
      include_empty: isEditing,
      per_page: 100,
    },
    step === 1 && mode === "manual",
  );

  const preview = usePreviewSale();
  const createSale = useCreateSale();
  const updateSale = useUpdateSale(saleId ?? 0);

  const totals = useMemo(
    () => computeSaleTotals(lines, costs.reduce((sum, cost) => sum + (parseMoneyInput(cost.amount) ?? 0), 0)),
    [lines, costs],
  );

  const stepNames = [
    t("steps.basics"),
    t("steps.allocation"),
    t("steps.lines"),
    t("steps.review"),
  ];

  function showBlockedReason(error: unknown) {
    const code = apiErrorCode(error);

    if (code === "insufficient_stock") {
      setBlockedReason(t("errors.insufficientStock"));
    } else if (code === "invalid_state") {
      setBlockedReason(t("errors.invalidState"));
    } else if (code === "overpayment") {
      setBlockedReason(t("errors.overpayment"));
    } else if (code === "document_has_payments") {
      setBlockedReason(t("errors.saleHasPayments"));
    } else if (code === "forbidden") {
      setBlockedReason(t("errors.forbidden"));
    }
  }

  function applyErrors(error: unknown) {
    applySaleApiErrors(
      error,
      (name, message) =>
        form.setError(name as FieldPath<SaleFormValues>, {
          type: "api",
          message,
        }),
    );
    showBlockedReason(error);
  }

  function presetRange(preset: (typeof API_PRESETS)[number]) {
    const common: DatePreset =
      preset === "this_week" ? "week" : preset === "this_month" ? "month" : "today";

    return dateRangePreset(common);
  }

  function applyDatePreset(preset: (typeof API_PRESETS)[number]) {
    form.setValue("dateRange.preset", preset, { shouldDirty: true });

    if (preset === "custom") {
      return;
    }

    const range = presetRange(preset);
    form.setValue("dateRange.from", range.from, { shouldDirty: true });
    form.setValue("dateRange.to", range.to, { shouldDirty: true });
  }

  function allocationDirty() {
    const dirty = form.formState.dirtyFields;

    return Boolean(
      dirty.mode ||
        dirty.dateRange ||
        dirty.rubberTypeId ||
        dirty.manualLotIds ||
        dirty.sellPricePerLb ||
        dirty.lines,
    );
  }

  async function buildLinesForPreview(values: SaleFormValues) {
    if (values.mode !== "manual") {
      form.setValue("lines", [], { shouldDirty: true });

      return values;
    }

    const lots = (stockLots.data?.items ?? []).filter((lot) =>
      values.manualLotIds.map(Number).includes(Number(lot.id)),
    );
    const price = parseMoneyInput(values.sellPricePerLb) ?? 0;
    const draftedLines = lots.map((lot) => draftFromLot(lot, price));

    if (draftedLines.length === 0 && values.lines.length > 0) {
      return values;
    }

    form.setValue("lines", draftedLines, { shouldDirty: true });

    return { ...values, lines: draftedLines };
  }

  async function goNext() {
    setBlockedReason(null);

    const valid = await form.trigger(STEP_FIELDS[step], { shouldFocus: true });

    if (!valid) {
      return;
    }

    if (step === 1) {
      const values = form.getValues();

      if (isEditing && !allocationDirty()) {
        setStep(2);
        return;
      }

      if (values.mode !== "manual" && !parseMoneyInput(values.sellPricePerLb)) {
        form.setError("sellPricePerLb", {
          type: "manual",
          message: t("defaultPriceRequired"),
        });
        return;
      }

      if (values.mode === "manual" && values.manualLotIds.length === 0) {
        form.setError("manualLotIds", {
          type: "manual",
          message: tValidation("required"),
        });
        return;
      }

      try {
        const withLines = await buildLinesForPreview(values);
        const input = buildSalePreviewInput(withLines);
        const result = await preview.mutateAsync(input);
        const previewLines = linesFromPreview(result);

        form.setValue("lines", previewLines, {
          shouldDirty: true,
          shouldValidate: true,
        });
      } catch (error) {
        applyErrors(error);
        return;
      }
    }

    setStep((current) => Math.min(current + 1, 3));
  }

  async function onSubmit(values: SaleFormValues) {
    setBlockedReason(null);

    try {
      const dirty = form.formState.dirtyFields;
      const updateFields: SaleUpdateFields = {
        buyer: Boolean(dirty.buyerId),
        saleDate: Boolean(dirty.saleDate),
        note: Boolean(dirty.note),
        allocation: allocationDirty(),
      };
      const created = isEditing
        ? await updateSale.mutateAsync(
            buildSaleUpdateInput(values, updateFields),
          )
        : await createSale.mutateAsync(buildSaleCreateInput(values));

      toast.success(isEditing ? t("updated") : t("created"));
      router.push(`/sales/${created.id}`);
    } catch (error) {
      applyErrors(error);
    }
  }

  async function submitFromReview() {
    const fields: FieldPath<SaleFormValues>[] = isEditing ? [] : STEP_FIELDS[3];
    const valid = fields.length === 0 || (await form.trigger(fields, { shouldFocus: true }));

    if (valid) {
      await form.handleSubmit(onSubmit)();
    }
  }

  if (isEditing && saleQuery.isPending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {tCommon("loading")}
      </p>
    );
  }

  if (isEditing && (saleQuery.isError || !sale)) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("edit")} />
        <Button type="button" variant="outline" onClick={() => router.push("/sales")}>
          <ArrowLeft aria-hidden="true" />
          {t("backToList")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEditing ? t("edit") : t("new")}
        description={isEditing ? sale?.voucher_no ?? "" : t("newDescription")}
        actions={
          <Button type="button" variant="outline" onClick={() => router.push("/sales")}>
            <ArrowLeft aria-hidden="true" />
            {t("backToList")}
          </Button>
        }
      />

      <ol className="grid gap-2 sm:grid-cols-4" aria-label={t("steps.label")}>
        {stepNames.map((name, index) => (
          <li key={name}>
            <button
              type="button"
              disabled={index > step}
              onClick={() => setStep(index)}
              className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm ${
                index === step
                  ? "border-primary bg-primary/5 font-medium"
                  : index < step
                    ? "border-border bg-muted/40"
                    : "border-border text-muted-foreground"
              }`}
              aria-current={index === step ? "step" : undefined}
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full border text-xs">
                {index < step ? <Check aria-hidden="true" /> : index + 1}
              </span>
              <span className="truncate">{name}</span>
            </button>
          </li>
        ))}
      </ol>

      {blockedReason ? (
        <p className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {blockedReason}
        </p>
      ) : null}

      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {step === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("steps.basics")}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="buyerId"
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <FormLabel>{t("buyer")}</FormLabel>
                      <FormControl>
                        <BuyerCombobox
                          value={field.value || null}
                          onChange={(buyer) =>
                            field.onChange(buyer ? Number(buyer.id) : 0)
                          }
                          disabled={isEditing && Boolean(sale?.deleted_at)}
                          invalid={Boolean(fieldState.error)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="saleDate"
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <FormLabel>{t("date")}</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          {...field}
                          aria-invalid={Boolean(fieldState.error) || undefined}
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
                    <FormItem className="sm:col-span-2">
                      <FormLabel>{t("note")}</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={3} maxLength={2000} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {isEditing ? (
                  <p className="text-xs text-muted-foreground sm:col-span-2">
                    {t("editRules")}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {step === 1 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("steps.allocation")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <FormField
                  control={form.control}
                  name="mode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("allocationMode")}</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value);
                          form.setValue("autoFill", value !== "manual", {
                            shouldDirty: true,
                          });
                        }}
                      >
                        <FormControl>
                          <SelectTrigger aria-label={t("allocationMode")}>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(["all_stock", "date_range", "rubber_type", "manual"] as SaleMode[]).map(
                            (option) => (
                              <SelectItem key={option} value={option}>
                                {t(`modes.${option}`)}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {mode === "date_range" ? (
                  <div className="space-y-3">
                    <FormField
                      control={form.control}
                      name="dateRange.preset"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t("dateRangePreset")}</FormLabel>
                          <Select
                            value={field.value}
                            onValueChange={(value) =>
                              applyDatePreset(value as (typeof API_PRESETS)[number])
                            }
                          >
                            <FormControl>
                              <SelectTrigger aria-label={t("dateRangePreset")}>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {API_PRESETS.map((preset) => (
                                <SelectItem key={preset} value={preset}>
                                  {t(`presets.${preset}`)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <DateRangeFields
                      from={dateRange.from}
                      to={dateRange.to}
                      onFromChange={(value) =>
                        form.setValue("dateRange.from", value, { shouldDirty: true })
                      }
                      onToChange={(value) =>
                        form.setValue("dateRange.to", value, { shouldDirty: true })
                      }
                      onPreset={(preset) =>
                        applyDatePreset(
                          preset === "week"
                            ? "this_week"
                            : preset === "month"
                              ? "this_month"
                              : "today",
                        )
                      }
                      label={t("filterDate")}
                    />
                  </div>
                ) : null}

                {mode === "rubber_type" ? (
                  <FormField
                    control={form.control}
                    name="rubberTypeId"
                    render={({ field, fieldState }) => (
                      <FormItem>
                        <FormLabel>{t("rubberType")}</FormLabel>
                        <Select
                          value={field.value === null ? "" : String(field.value)}
                          onValueChange={(value) => field.onChange(Number(value))}
                        >
                          <FormControl>
                            <SelectTrigger
                              aria-label={t("rubberType")}
                              aria-invalid={Boolean(fieldState.error) || undefined}
                            >
                              <SelectValue placeholder={t("rubberTypePlaceholder")} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {(rubberTypes.data?.items ?? []).map((rubberType) => (
                              <SelectItem key={rubberType.id} value={String(rubberType.id)}>
                                {rubberType.name_en}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}

                <FormField
                  control={form.control}
                  name="sellPricePerLb"
                  render={({ field, fieldState }) => (
                    <FormItem className="max-w-xs">
                      <FormLabel>{t("defaultSellPrice")}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          inputMode="numeric"
                          aria-invalid={Boolean(fieldState.error) || undefined}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {mode === "manual" ? (
                  <div className="space-y-3">
                    <FormField
                      control={form.control}
                      name="manualLotIds"
                      render={({ fieldState }) => (
                        <FormItem>
                          <FormLabel>{t("selectLots")}</FormLabel>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <Input
                              value={lotSearch}
                              onChange={(event) => setLotSearch(event.target.value)}
                              placeholder={t("lotSearchPlaceholder")}
                              aria-label={tCommon("search")}
                            />
                            <Select value={lotTypeFilter} onValueChange={setLotTypeFilter}>
                              <SelectTrigger aria-label={t("rubberType")} className="sm:w-52">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="all">{tCommon("all")}</SelectItem>
                                {(rubberTypes.data?.items ?? []).map((rubberType) => (
                                  <SelectItem key={rubberType.id} value={String(rubberType.id)}>
                                    {rubberType.name_en}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <FormMessage>{fieldState.error?.message}</FormMessage>
                        </FormItem>
                      )}
                    />

                    <div className="max-h-80 overflow-auto rounded-md border">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-muted text-xs">
                          <tr>
                            <th className="p-2 text-left" />
                            <th className="p-2 text-left">{t("lot")}</th>
                            <th className="p-2 text-left">{t("rubberType")}</th>
                            <th className="p-2 text-right">{t("remaining")}</th>
                            <th className="p-2 text-right">{t("buyPrice")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(stockLots.data?.items ?? []).map((lot) => {
                            const checked = manualLotIds
                              .map(Number)
                              .includes(Number(lot.id));

                            return (
                              <tr key={lot.id} className="border-t">
                                <td className="p-2">
                                  <Checkbox
                                    checked={checked}
                                    aria-label={`${t("selectLot")} ${lot.voucher_no ?? lot.id}`}
                                    onCheckedChange={() => {
                                      const next = checked
                                        ? manualLotIds.filter(
                                            (id) => Number(id) !== Number(lot.id),
                                          )
                                        : [...manualLotIds, Number(lot.id)];

                                      form.setValue("manualLotIds", next, {
                                        shouldDirty: true,
                                        shouldValidate: true,
                                      });
                                    }}
                                  />
                                </td>
                                <td className="p-2 whitespace-nowrap">
                                  {lot.voucher_no ?? lot.id}
                                  <span className="block text-xs text-muted-foreground">
                                    {lot.purchase_date ?? "—"}
                                  </span>
                                </td>
                                <td className="p-2">{lot.rubber_type?.name_en ?? "—"}</td>
                                <td className="p-2 text-right tabular-nums">
                                  {formatLb(lot.remaining_lb)}
                                </td>
                                <td className="p-2 text-right tabular-nums">
                                  {formatKyats(lot.price_per_lb)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-muted-foreground">{t("manualLotHint")}</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {step === 2 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("steps.lines")}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">{t("lineHint")}</p>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{t("rubberType")}</p>
                    <Select value={priceTypeId} onValueChange={setPriceTypeId}>
                      <SelectTrigger aria-label={t("rubberType")} className="w-52">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from(
                          new Map(
                            lines.map((line) => [
                              line.rubberTypeId,
                              line.rubberTypeId,
                            ]),
                          ).keys(),
                        ).map((rubberTypeIdValue) => (
                          <SelectItem
                            key={rubberTypeIdValue}
                            value={String(rubberTypeIdValue)}
                          >
                            {rubberTypes.data?.items.find(
                              (item) => Number(item.id) === rubberTypeIdValue,
                            )?.name_en ?? rubberTypeIdValue}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{t("sellPrice")}</p>
                    <Input
                      value={priceForType}
                      onChange={(event) => setPriceForType(event.target.value)}
                      inputMode="numeric"
                      aria-label={t("sellPrice")}
                      className="w-40"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!priceTypeId || !parseMoneyInput(priceForType)}
                    onClick={() =>
                      form.setValue(
                        "lines",
                        setPriceForRubberType(
                          lines,
                          Number(priceTypeId),
                          priceForType,
                        ),
                        { shouldDirty: true, shouldValidate: true },
                      )
                    }
                  >
                    {t("applyPriceToType")}
                  </Button>
                </div>

                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted text-xs">
                      <tr>
                        <th className="p-2 text-left">{t("lot")}</th>
                        <th className="p-2 text-left">{t("rubberType")}</th>
                        <th className="p-2 text-right">{t("remaining")}</th>
                        <th className="p-2 text-right">
                          <HelpTip
                            label={t("weightOut")}
                            helpText={tHelp("tooltip.weightOut")}
                          />
                        </th>
                        <th className="p-2 text-right">
                          <HelpTip
                            label={t("weightSold")}
                            helpText={tHelp("tooltip.weightSold")}
                          />
                        </th>
                        <th className="p-2 text-right">{t("sellPrice")}</th>
                        <th className="p-2 text-right">{t("lineRevenue")}</th>
                        <th className="p-2 text-right">{t("lineCost")}</th>
                        <th className="p-2 text-right">{tCommon("actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((field, index) => {
                        const lineTotals = computeSaleTotals([field]);

                        return (
                          <tr key={`${field.purchaseItemId}-${index}`} className="border-t align-top">
                            <td className="p-2 whitespace-nowrap">
                              {field.lotVoucherNo ?? field.purchaseItemId}
                            </td>
                            <td className="p-2">
                              {rubberTypes.data?.items.find(
                                (item) => Number(item.id) === field.rubberTypeId,
                              )?.name_en ?? field.rubberTypeId}
                            </td>
                            <td className="p-2 text-right tabular-nums">
                              {formatLb(field.remainingLb)}
                            </td>
                            <td className="p-2">
                              <FormField
                                control={form.control}
                                name={`lines.${index}.weightOutLb`}
                                render={({ field: input, fieldState }) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        {...input}
                                        inputMode="decimal"
                                        className="w-24 text-right"
                                        aria-invalid={Boolean(fieldState.error) || undefined}
                                        disabled={mode !== "manual" && isEditing}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </td>
                            <td className="p-2">
                              <FormField
                                control={form.control}
                                name={`lines.${index}.weightSoldLb`}
                                render={({ field: input, fieldState }) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        {...input}
                                        inputMode="decimal"
                                        className="w-24 text-right"
                                        aria-invalid={Boolean(fieldState.error) || undefined}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </td>
                            <td className="p-2">
                              <FormField
                                control={form.control}
                                name={`lines.${index}.sellPricePerLb`}
                                render={({ field: input, fieldState }) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        {...input}
                                        inputMode="numeric"
                                        className="w-28 text-right"
                                        aria-invalid={Boolean(fieldState.error) || undefined}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </td>
                            <td className="p-2 text-right tabular-nums">
                              {formatKyats(lineTotals.totalRevenue)}
                            </td>
                            <td className="p-2 text-right tabular-nums">
                              {formatKyats(lineTotals.totalCost)}
                            </td>
                            <td className="p-2 text-right">
                              {mode === "manual" ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`${tCommon("remove")} ${index + 1}`}
                                  onClick={() => form.setValue("lines", lines.filter((_, i) => i !== index), { shouldDirty: true })}
                                >
                                  <Trash2 aria-hidden="true" />
                                </Button>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <SummaryCard label={t("totalWeightOut")}>{formatLb(totals.totalWeightOutLb)}</SummaryCard>
                  <SummaryCard label={t("totalWeightSold")}>{formatLb(totals.totalWeightSoldLb)}</SummaryCard>
                  <SummaryCard label={t("totalRevenue")}>{formatKyats(totals.totalRevenue)}</SummaryCard>
                  <SummaryCard
                    label={
                      <HelpTip
                        label={t("grossProfit")}
                        helpText={tHelp("tooltip.grossProfit")}
                      />
                    }
                  >
                    {formatKyats(totals.grossProfit)}
                  </SummaryCard>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {step === 3 ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t("steps.review")}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <SummaryCard label={t("buyer")}>{String(buyerId)}</SummaryCard>
                    <SummaryCard label={t("date")}>{saleDate}</SummaryCard>
                    <SummaryCard label={t("totalRevenue")}>{formatKyats(totals.totalRevenue)}</SummaryCard>
                    <SummaryCard
                      label={
                        <HelpTip
                          label={t("grossProfit")}
                          helpText={tHelp("tooltip.grossProfit")}
                        />
                      }
                    >
                      {formatKyats(totals.grossProfit)}
                    </SummaryCard>
                    <SummaryCard label={t("linkedCosts")}>{formatKyats(totals.linkedCosts)}</SummaryCard>
                    <SummaryCard
                      label={
                        <HelpTip
                          label={t("netProfit")}
                          helpText={tHelp("tooltip.netProfit")}
                        />
                      }
                    >
                      {formatKyats(totals.netProfit)}
                    </SummaryCard>
                    <SummaryCard
                      label={
                        <HelpTip
                          label={t("weightOutShort")}
                          helpText={tHelp("tooltip.weightOut")}
                        />
                      }
                    >
                      {formatLb(totals.totalWeightOutLb)}
                    </SummaryCard>
                    <SummaryCard
                      label={
                        <HelpTip
                          label={t("weightSoldShort")}
                          helpText={tHelp("tooltip.weightSold")}
                        />
                      }
                    >
                      {formatLb(totals.totalWeightSoldLb)}
                    </SummaryCard>
                  </div>

                  {isEditing ? (
                    <p className="text-sm text-muted-foreground">{t("editReviewNote")}</p>
                  ) : null}
                </CardContent>
              </Card>

              {!isEditing ? (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">{tPayments("initialPayment")}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <FormField
                        control={form.control}
                        name="initialPayment.enabled"
                        render={({ field }) => (
                          <FormItem className="flex items-center gap-2">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={(value) => field.onChange(value === true)}
                                aria-label={tPayments("addPayment")}
                              />
                            </FormControl>
                            <FormLabel>{tPayments("addPayment")}</FormLabel>
                          </FormItem>
                        )}
                      />

                      {initialPayment.enabled ? (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                          <FormField
                            control={form.control}
                            name="initialPayment.amount"
                            render={({ field, fieldState }) => (
                              <FormItem>
                                <FormLabel>{tPayments("amount")}</FormLabel>
                                <FormControl>
                                  <Input
                                    {...field}
                                    inputMode="numeric"
                                    aria-invalid={Boolean(fieldState.error) || undefined}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="initialPayment.method"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>{tPayments("method")}</FormLabel>
                                <Select value={field.value} onValueChange={field.onChange}>
                                  <FormControl>
                                    <SelectTrigger aria-label={tPayments("method")}>
                                      <SelectValue />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {PAYMENT_METHODS.map((method) => (
                                      <SelectItem key={method} value={method}>
                                        {tPayments(`methodLabels.${method === "bank_transfer" ? "bankTransfer" : method}`)}
                                      </SelectItem>
                                    ))}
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
                                  <Input {...field} />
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
                    <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
                      <CardTitle className="text-base">{t("costsTitle")}</CardTitle>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          appendCost({
                            category: "transport",
                            amount: "",
                            note: "",
                          })
                        }
                      >
                        <Plus aria-hidden="true" />
                        {tExpenses("addCost")}
                      </Button>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {costFields.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{t("noCosts")}</p>
                      ) : null}
                      {costFields.map((field, index) => (
                        <div key={field.id} className="grid gap-3 rounded-md border p-3 sm:grid-cols-12">
                          <FormField
                            control={form.control}
                            name={`costs.${index}.category`}
                            render={({ field: input }) => (
                              <FormItem className="sm:col-span-3">
                                <FormLabel>{tExpenses("category")}</FormLabel>
                                <Select value={input.value} onValueChange={input.onChange}>
                                  <FormControl>
                                    <SelectTrigger aria-label={`${tExpenses("category")} ${index + 1}`}>
                                      <SelectValue />
                                    </SelectTrigger>
                                  </FormControl>
                                  <SelectContent>
                                    {EXPENSE_CATEGORIES.map((category) => (
                                      <SelectItem key={category} value={category}>
                                        {tExpenses(`categories.${category}`)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name={`costs.${index}.amount`}
                            render={({ field: input, fieldState }) => (
                              <FormItem className="sm:col-span-3">
                                <FormLabel>{tPayments("amount")}</FormLabel>
                                <FormControl>
                                  <Input
                                    {...input}
                                    inputMode="numeric"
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
                            render={({ field: input, fieldState }) => (
                              <FormItem className="sm:col-span-5">
                                <FormLabel>{t("note")}</FormLabel>
                                <FormControl>
                                  <Input
                                    {...input}
                                    aria-invalid={Boolean(fieldState.error) || undefined}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <div className="flex items-end sm:col-span-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`${tCommon("remove")} ${index + 1}`}
                              onClick={() => removeCost(index)}
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </>
              ) : null}
            </>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={step === 0}
              onClick={() => setStep((current) => Math.max(current - 1, 0))}
            >
              <ArrowLeft aria-hidden="true" />
              {tCommon("back")}
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              {form.formState.isDirty ? (
                <p className="text-xs text-muted-foreground" role="status">
                  {tCommon("unsaved")}
                </p>
              ) : null}
              {step < 3 ? (
                <Button
                  type="button"
                  disabled={preview.isPending}
                  onClick={() => void goNext()}
                >
                  {preview.isPending ? tCommon("loading") : tCommon("next")}
                  <ArrowRight aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={createSale.isPending || updateSale.isPending}
                  onClick={() => void submitFromReview()}
                >
                  {createSale.isPending || updateSale.isPending
                    ? tCommon("loading")
                    : tCommon("save")}
                </Button>
              )}
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}

function draftFromLot(lot: StockLot, price: number) {
  return {
    purchaseItemId: Number(lot.id),
    rubberTypeId: Number(lot.rubber_type?.id ?? 0),
    lotVoucherNo: lot.voucher_no ?? undefined,
    purchaseDate: lot.purchase_date ?? undefined,
    costPricePerLb: lot.price_per_lb,
    remainingLb: lot.remaining_lb,
    weightOutLb: lot.remaining_lb,
    weightSoldLb: lot.remaining_lb,
    sellPricePerLb: String(price),
  };
}
