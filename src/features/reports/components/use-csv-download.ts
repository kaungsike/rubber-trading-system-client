"use client";

import { useCallback, useState } from "react";

import { reportsApi, type CsvReportKey } from "../api";
import type { ReportParams } from "../types";

export function useCsvDownload() {
  const [isDownloading, setIsDownloading] = useState(false);

  const download = useCallback(
    async (
      report: CsvReportKey,
      params: ReportParams,
      fallbackName: string,
    ) => {
      setIsDownloading(true);

      try {
        const result = await reportsApi.downloadCsv(
          report,
          params,
          fallbackName,
        );
        const url = URL.createObjectURL(result.blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = result.filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      } finally {
        setIsDownloading(false);
      }
    },
    [],
  );

  return { isDownloading, download };
}
