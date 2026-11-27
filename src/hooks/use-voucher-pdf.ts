"use client";

import { useEffect, useRef, useState } from "react";

import { api } from "@/lib/api";

/** Fetch a PDF blob through the authenticated API instance. */
export async function fetchVoucherPdf(url: string): Promise<Blob> {
  const response = await api.get<Blob>(url, { responseType: "blob" });

  return response.data;
}

export type UseVoucherPdfOptions = {
  fetchPdf: () => Promise<Blob>;
  voucherNo: string | undefined;
  id: string | number;
  language: string;
  size: string;
  autoDownload?: boolean;
};

export function useVoucherPdf({
  fetchPdf,
  voucherNo,
  id,
  language,
  size,
  autoDownload = false,
}: UseVoucherPdfOptions) {
  const [isFetchingPdf, setIsFetchingPdf] = useState(false);
  const autoDownloaded = useRef(false);

  const filename = `voucher-${voucherNo ?? id}-${language}-${size}.pdf`;

  async function downloadPdf() {
    setIsFetchingPdf(true);

    try {
      const blob = await fetchPdf();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } finally {
      setIsFetchingPdf(false);
    }
  }

  async function openPdf() {
    const target = window.open("", "_blank", "noopener,noreferrer");
    setIsFetchingPdf(true);

    try {
      const blob = await fetchPdf();
      const url = URL.createObjectURL(blob);

      if (target) {
        target.location.href = url;
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }

      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } finally {
      setIsFetchingPdf(false);
    }
  }

  useEffect(() => {
    if (!autoDownload || autoDownloaded.current || voucherNo === undefined) {
      return;
    }

    autoDownloaded.current = true;
    void downloadPdf();
    // Wait until the voucher number is known so the filename is complete.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDownload, voucherNo]);

  return { isFetchingPdf, downloadPdf, openPdf };
}
