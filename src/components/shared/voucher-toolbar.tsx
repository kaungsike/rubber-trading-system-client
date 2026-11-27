"use client";

import Link from "next/link";
import { ArrowLeft, Download, ExternalLink, Printer } from "lucide-react";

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
  isFetchingPdf: boolean;
  onDownload: () => void;
  onOpen: () => void;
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
  openPdfLabel: string;
  downloadPdfLabel: string;
  printHint: string;
};

export function VoucherToolbar({
  backHref,
  backLabel,
  isFetchingPdf,
  onDownload,
  onOpen,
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
  openPdfLabel,
  downloadPdfLabel,
  printHint,
}: VoucherToolbarProps) {
  return (
    <div className="no-print space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" asChild>
          <Link href={backHref}>
            <ArrowLeft aria-hidden="true" />
            {backLabel}
          </Link>
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onPrint}>
            <Printer aria-hidden="true" />
            {printLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isFetchingPdf}
            onClick={onOpen}
          >
            <ExternalLink aria-hidden="true" />
            {openPdfLabel}
          </Button>
          <Button type="button" disabled={isFetchingPdf} onClick={onDownload}>
            <Download aria-hidden="true" />
            {downloadPdfLabel}
          </Button>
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

      <p className="text-xs text-muted-foreground">{printHint}</p>
    </div>
  );
}
