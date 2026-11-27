"use client";

import { FileDown } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { CsvReportKey } from "../api";
import type { ReportParams } from "../types";
import { useCsvDownload } from "./use-csv-download";

type CsvExportButtonProps = {
  report: CsvReportKey;
  params: ReportParams;
  filenameBase: string;
  label: string;
  disabled?: boolean;
};

export function CsvExportButton({
  report,
  params,
  filenameBase,
  label,
  disabled = false,
}: CsvExportButtonProps) {
  const { isDownloading, download } = useCsvDownload();

  const suffix =
    params.from && params.to
      ? `${params.from}-${params.to}`
      : new Date().toISOString().slice(0, 10);

  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={disabled || isDownloading}
      onClick={() => {
        void download(report, params, `${filenameBase}-${suffix}.csv`);
      }}
    >
      <FileDown aria-hidden="true" />
      {isDownloading ? "…" : label}
    </Button>
  );
}
