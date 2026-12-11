"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type VoucherToolbarProps = {
  backHref: string;
  backLabel: string;
  onPrint: () => void;
  language: "en" | "my";
  onLanguageChange: (value: "en" | "my") => void;
  size: "a4" | "receipt";
  onSizeChange: (value: "a4" | "receipt") => void;
  languageLabel: string;
  paperSizeLabel: string;
  a4Label: string;
  receiptLabel: string;
  printLabel: string;
  printHint: string;
};

export function VoucherToolbar({
  backHref,
  backLabel,
  onPrint,
  language,
  onLanguageChange,
  size,
  onSizeChange,
  languageLabel,
  paperSizeLabel,
  a4Label,
  receiptLabel,
  printLabel,
  printHint,
}: VoucherToolbarProps) {
  return (
    <div className="no-print space-y-4 print:m-0 print:p-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" className="shrink-0" asChild>
          <Link href={backHref}>
            <ArrowLeft aria-hidden="true" />
            {backLabel}
          </Link>
        </Button>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button type="button" variant="outline" className="shrink-0" onClick={onPrint}>
            <Printer aria-hidden="true" />
            {printLabel}
          </Button>
          <p className="min-w-0 text-xs text-muted-foreground">{printHint}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{languageLabel}</p>
          <Select
            value={language}
            onValueChange={(value) =>
              onLanguageChange(value as "en" | "my")
            }
          >
            <SelectTrigger
              aria-label={languageLabel}
              className="w-full sm:max-w-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">English</SelectItem>
              <SelectItem value="my">မြန်မာ</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{paperSizeLabel}</p>
          <Select
            value={size}
            onValueChange={(value) =>
              onSizeChange(value as "a4" | "receipt")
            }
          >
            <SelectTrigger
              aria-label={paperSizeLabel}
              className="w-full sm:max-w-xs"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="a4">{a4Label}</SelectItem>
              <SelectItem value="receipt">{receiptLabel}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}