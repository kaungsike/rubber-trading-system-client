"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dailyPricesApi } from "@/lib/master-data-api";

const PRICE_GRID_ROOT_KEY = ["daily-prices", "grid"] as const;
const PRICE_HISTORY_ROOT_KEY = ["daily-prices", "history"] as const;
const LATEST_PRICES_ROOT_KEY = ["daily-prices", "latest"] as const;

type CopyPricesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toDate: string;
  onCopied: () => void;
};

export function CopyPricesDialog({
  open,
  onOpenChange,
  toDate,
  onCopied,
}: CopyPricesDialogProps) {
  const t = useTranslations("prices");
  const tCommon = useTranslations("common");
  const tApi = useTranslations("api");
  const queryClient = useQueryClient();

  const [fromDate, setFromDate] = useState("");
  const [targetDate, setTargetDate] = useState(toDate);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setFromDate("");
      setTargetDate(toDate);
      setError("");
    }

    onOpenChange(nextOpen);
  }

  async function handleCopy() {
    if (!fromDate || !targetDate || fromDate >= targetDate) {
      setError(tApi("validationFailed"));
      return;
    }

    setPending(true);

    try {
      const response = await dailyPricesApi.copy({
        from_date: fromDate,
        to_date: targetDate,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PRICE_GRID_ROOT_KEY }),
        queryClient.invalidateQueries({ queryKey: PRICE_HISTORY_ROOT_KEY }),
        queryClient.invalidateQueries({ queryKey: LATEST_PRICES_ROOT_KEY }),
      ]);

      toast.success(t("copied", { count: response.data.copied }));
      onCopied();
      handleOpenChange(false);
    } catch {
      // The API interceptor already shows the error toast.
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("copy")}</DialogTitle>
          <DialogDescription>{t("copyDescription")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="copy-from-date">{t("fromDate")}</Label>
            <Input
              id="copy-from-date"
              type="date"
              value={fromDate}
              disabled={pending}
              onChange={(event) => {
                setFromDate(event.target.value);
                setError("");
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="copy-to-date">{t("toDate")}</Label>
            <Input
              id="copy-to-date"
              type="date"
              value={targetDate}
              disabled={pending}
              onChange={(event) => {
                setTargetDate(event.target.value);
                setError("");
              }}
            />
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => handleOpenChange(false)}
          >
            {tCommon("cancel")}
          </Button>
          <Button type="button" disabled={pending} onClick={handleCopy}>
            {t("copy")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
