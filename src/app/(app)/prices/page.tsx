"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { format } from "date-fns";
import { CheckCircle, AlertCircle, ChevronLeft, Loader2, Save, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UnitInput } from "@/components/ui/unit-input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

import { dailyPricesApi } from "@/lib/master-data-api";
import { formatKyats, formatLongDate } from "@/lib/format";
import { todayInYangon } from "@/lib/date";
import { useTodayPrices, usePreviousDayPrices, type LatestPriceItem } from "@/features/prices";
import {
  applyPreviousPrices,
  parsePriceInput,
  priceNeedsConfirmation,
  shouldShowSavedBanner,
  validatePriceInput,
} from "@/features/prices/validation";

function formatNumberWithCommas(num: number | string): string {
  const str = String(num).replace(/,/g, "");
  const parts = str.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return parts.join(".");
}

interface PriceRowData {
  id: string;
  code: string;
  nameEn: string;
  nameMy: string;
  currentPrice: number | null;
  previousPrice: number | null;
  previousDate: string | null;
  hasChanged: boolean;
  inputValue: string;
  error: string | null;
  warning: string | null;
}

function PricesPageContent() {
  const t = useTranslations("prices");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const today = todayInYangon();
  const todayStr = today;
  const formattedDate = formatLongDate(
    new Date(today + "T00:00:00"),
    locale,
  );

  const { isPending, isError, pricesByType, missingTypes, refetch } = useTodayPrices();
  const { previousPrices } = usePreviousDayPrices();

  const [rows, setRows] = useState<PriceRowData[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");
  const [lastSaved, setLastSaved] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (saveStatus !== "success") return;
    const timer = setTimeout(() => setSaveStatus("idle"), 5000);
    return () => clearTimeout(timer);
  }, [saveStatus]);

  const validationMessages = {
    required: t("validation.required"),
    positive: t("validation.positive"),
    number: t("validation.number"),
    warn30Percent: t("warn30Percent"),
  };

  // Compute hasPreviousPrices during render from the data
  const hasPreviousPrices = !isPending && !isError && pricesByType
    ? Array.from((pricesByType as Map<string, LatestPriceItem | null>).entries())
        .filter((entry): entry is [string, LatestPriceItem] => entry[1] !== null)
        .some(([, item]) => previousPrices.has(String(item.rubber_type_id)))
    : false;

  useEffect(() => {
    if (isPending || isError || !pricesByType) return;

    const pricesMap = pricesByType as Map<string, LatestPriceItem | null>;
    const entries = Array.from(pricesMap.entries())
      .filter((entry): entry is [string, LatestPriceItem] => entry[1] !== null);

    const activeTypes = entries.map(([id, priceItem]) => {
      const prev = previousPrices.get(id) ?? null;
      const currentPrice = priceItem.price_per_lb;

      return {
        id,
        code: priceItem.code,
        nameEn: priceItem.name_en,
        nameMy: priceItem.name_my,
        currentPrice,
        previousPrice: prev?.price ?? null,
        previousDate: prev?.date ?? null,
        hasChanged: false,
        inputValue: currentPrice !== null ? formatNumberWithCommas(currentPrice) : "",
        error: currentPrice === null ? t("validation.required") : null,
        warning: null,
      };
    });

    // Check for 30% difference from previous price
    activeTypes.forEach((row: PriceRowData) => {
      if (
        row.currentPrice !== null &&
        row.currentPrice !== row.previousPrice &&
        priceNeedsConfirmation(row.currentPrice, row.previousPrice)
      ) {
        row.warning = t("warn30Percent");
      }
    });

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRows(activeTypes);
    setLastSaved(missingTypes.length === 0);
  }, [isPending, isError, pricesByType, missingTypes, previousPrices, t]);

  const handleInputChange = (index: number, value: string) => {
    setRows((prev) => {
      const newRows = [...prev];
      const row = newRows[index];
      const num = parsePriceInput(value);
      const wasEmpty = row.inputValue === "";
      const result = validatePriceInput(value, row.previousPrice, validationMessages, {
        suppressWarning: wasEmpty,
      });

      newRows[index] = {
        ...row,
        inputValue: value,
        hasChanged: num !== row.currentPrice,
        error: result.error,
        warning: result.warning,
      };

      return newRows;
    });
  };

  const handleBlur = (index: number) => {
    setRows((prev) => {
      const newRows = [...prev];
      const row = newRows[index];

      newRows[index] = {
        ...row,
        error: validatePriceInput(row.inputValue, row.previousPrice, validationMessages)
          .error,
      };

      return newRows;
    });
  };

  const handleSameAsYesterday = () => {
    if (!hasPreviousPrices) return;

    setRows((prev) => applyPreviousPrices(prev, formatNumberWithCommas));
  };

  const handleSave = async () => {
    const hasErrors = rows.some((r) => r.error !== null);
    if (hasErrors) {
      toast.error(t("saveFailed"));
      return;
    }

    if (rows.some((r) => r.warning !== null)) {
      setConfirmOpen(true);
      return;
    }

    await doSave();
  };

  const doSave = async () => {
    setIsSaving(true);
    setSaveStatus("idle");

    try {
      const prices = rows
        .filter((r) => r.hasChanged || r.currentPrice === null)
        .map((r) => ({
          rubber_type_id: Number(r.id),
          price_per_lb: parsePriceInput(r.inputValue),
          note: null,
        }));

      if (prices.length === 0) {
        setSaveStatus("success");
        setLastSaved(true);
        toast.success(t("saved"));
        setIsSaving(false);
        return;
      }

      await dailyPricesApi.upsert(todayStr, prices);
      setSaveStatus("success");
      setLastSaved(true);
      await refetch();

      toast.success(t("saved"));
    } catch {
      setSaveStatus("error");
      toast.error(t("saveFailed"), {
        description: tCommon("retry"),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleGoToBuy = () => {
    router.push("/purchases/new");
  };

  const handleGoHome = () => {
    router.push("/");
  };

  if (isPending) {
    return (
      <div className="space-y-6">
        <Card>
          <CardContent className="py-12 text-center">
            <Loader2 className="size-8 animate-spin mx-auto text-primary" />
            <p className="mt-2 text-muted-foreground">{tCommon("loading")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <div className="rounded-md border border-destructive bg-destructive/5 p-4 text-sm">
          <p className="font-medium">{tCommon("retry")}</p>
        </div>
        <Button variant="outline" onClick={() => refetch()}>
          <Loader2 className="size-4 mr-2" />
          {tCommon("retry")}
        </Button>
      </div>
    );
  }

  const allHavePrice = missingTypes.length === 0;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">
          {formattedDate} · {t("subtitle")}
        </p>
      </div>

      {!lastSaved && (
        <div className="rounded-md border border-amber-500 bg-amber-50 p-4 text-sm">
          <div className="flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-medium text-amber-900">{t("missingPriceTitle")}</p>
              <ul className="list-disc pl-5">
                {missingTypes.map((m: { id: string; name: string }) => (
                  <li key={m.id} className="text-destructive">
                    {m.name}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {lastSaved && allHavePrice && (
        <div className="rounded-md border border-green-500 bg-green-50 p-4 text-sm text-green-900">
          <div className="flex items-start gap-2">
            <CheckCircle className="size-4 shrink-0" aria-hidden="true" />
            <p>{t("alreadySet")}</p>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <Button
          variant="outline"
          size="lg"
          onClick={handleSameAsYesterday}
          disabled={!hasPreviousPrices || isSaving}
          className="h-11 min-w-[200px]"
        >
          {!hasPreviousPrices ? (
            <>
              <AlertCircle className="size-4 mr-2" />
              {t("sameAsYesterdayDisabled")}
            </>
          ) : (
            <>
              {isSaving && <Loader2 className="size-4 mr-2 animate-spin" />}
              {t("sameAsYesterday")}
            </>
          )}
        </Button>
      </div>

      <Separator />

      <Card>
        <CardContent className="space-y-4 p-4 sm:p-6">
          {rows.map((row, index) => (
            <div
              key={row.id}
              className={`space-y-2 rounded-md border p-4 ${
                row.error ? "border-destructive bg-destructive/5" : "border-border"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-lg font-semibold">{row.nameMy}</p>
                  <p className="text-sm text-muted-foreground">{row.code} — {row.nameEn}</p>
                </div>
                {row.hasChanged && row.inputValue && !row.error && (
                  <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                    <AlertCircle className="size-3" />
                    ပြောင်းထားသည်
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor={`price-${index}`} className="sr-only">
                  {t("subtitle")}
                </Label>
                <UnitInput
                  id={`price-${index}`}
                  unit="Ks"
                  type="text"
                  inputMode="numeric"
                  value={row.inputValue}
                  onChange={(e) => handleInputChange(index, e.target.value)}
                  onBlur={() => handleBlur(index)}
                  disabled={isSaving}
                  className={`h-11 text-right text-lg font-medium tabular-nums ${
                    row.error ? "border-destructive focus:border-destructive focus:ring-destructive/20" : ""
                  } ${row.warning ? "border-amber-500 focus:border-amber-500 focus:ring-amber-500/20" : ""}`}
                  placeholder="0"
                  aria-invalid={row.error ? "true" : row.warning ? "true" : undefined}
                  aria-describedby={row.error ? `price-error-${index}` : row.warning ? `price-warn-${index}` : undefined}
                />
                {row.error && (
                  <p id={`price-error-${index}`} className="mt-1 text-xs text-destructive" role="alert">
                    {row.error}
                  </p>
                )}
                {row.warning && !row.error && (
                  <p id={`price-warn-${index}`} className="mt-1 text-xs text-amber-600" role="alert">
                    {row.warning}
                  </p>
                )}
                {row.previousPrice && row.previousDate && row.previousDate !== todayStr && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("previousPriceLabel", { price: formatKyats(row.previousPrice), date: format(new Date(row.previousDate), "dd/MM/yyyy") })}
                  </p>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {!lastSaved && missingTypes.length > 0 && (
        <div className="rounded-md border border-destructive bg-destructive/5 p-4 text-sm text-destructive" role="alert">
          <div className="flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <div>
              {missingTypes.map((m: { id: string; name: string }, i: number) => (
                <span key={m.id}>
                  {m.name}
                  {i < missingTypes.length - 1 ? ", " : ""}
                </span>
              ))}
              {" "}
              {t("missingPriceMessage", { types: "" })}
            </div>
          </div>
        </div>
      )}

      <div className="sticky bottom-0 flex gap-3 border-t bg-background/95 backdrop-blur p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-11 flex-1"
          onClick={handleGoHome}
          disabled={isSaving}
        >
          <ChevronLeft className="size-4 mr-2" />
          {t("goHome")}
        </Button>
        <Button
          type="button"
          size="lg"
          className="h-11 flex-1"
          onClick={handleSave}
          disabled={isSaving}
        >
          <Save className="size-4 mr-2" />
          {isSaving ? t("saving") : t("save")}
        </Button>
      </div>

      {shouldShowSavedBanner(saveStatus, lastSaved) && (
        <div className="fixed left-1/2 top-20 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 animate-in fade-in">
          <div className="grid gap-1 rounded-lg border border-green-500 bg-green-50 p-4 shadow-lg">
            <div className="flex items-center gap-2">
              <CheckCircle className="size-5 text-green-600" />
              <p className="flex-1 font-medium text-green-900">{t("saved")}</p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11 shrink-0"
                onClick={() => setSaveStatus("idle")}
                aria-label={tCommon("close")}
              >
                <X className="size-5" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex gap-2 mt-2">
              <Button
                size="sm"
                variant="default"
                className="h-11 flex-1"
                onClick={handleGoToBuy}
              >
                {t("goToBuy")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-11 flex-1"
                onClick={handleGoHome}
              >
                {t("goHome")}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("warn30Percent")}</DialogTitle>
            <DialogDescription>{t("confirmLargeChange")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setConfirmOpen(false)}
            >
              {tCommon("cancel")}
            </Button>
            <Button
              type="button"
              className="h-11"
              onClick={() => {
                setConfirmOpen(false);
                void doSave();
              }}
            >
              {tCommon("confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PricesPage() {
  return <PricesPageContent />;
}