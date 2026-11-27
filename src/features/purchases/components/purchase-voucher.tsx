"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Download, ExternalLink, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPrintedAt } from "@/lib/date";
import { formatKyats, formatLb } from "@/lib/format";

import { purchasesApi } from "../api";
import { usePurchaseVoucher } from "../hooks";
import type {
  PurchaseVoucherLanguage,
  VoucherSize,
} from "../types";

type PurchaseVoucherProps = {
  id: number | string;
  autoDownload?: boolean;
};

export function PurchaseVoucher({
  id,
  autoDownload = false,
}: PurchaseVoucherProps) {
  const appLocale = useLocale();
  const t = useTranslations("voucher");
  const [language, setLanguage] = useState<PurchaseVoucherLanguage>(
    appLocale === "my" ? "my" : "en",
  );
  const [size, setSize] = useState<VoucherSize>("a4");
  const [isFetchingPdf, setIsFetchingPdf] = useState(false);
  const autoDownloaded = useRef(false);

  const printedAt = useSyncExternalStore(
    noopSubscribe,
    () => formatPrintedAt(language),
    () => "",
  );

  const query = usePurchaseVoucher(id, language);
  const voucher = query.data;

  async function fetchPdf(): Promise<Blob> {
    const response = await purchasesApi.voucherPdf(id, language, size);

    return response.data;
  }

  async function downloadPdf() {
    setIsFetchingPdf(true);

    try {
      const blob = await fetchPdf();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `voucher-${voucher?.voucher_no ?? id}-${language}-${size}.pdf`;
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
    if (!autoDownload || autoDownloaded.current || !voucher) {
      return;
    }

    autoDownloaded.current = true;
    void downloadPdf();
    // The voucher check prevents downloading before the filename is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDownload, voucher]);

  const label = (key: string, fallback: string) =>
    voucher?.labels[key] ?? fallback;

  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button type="button" variant="outline" asChild>
            <Link href={`/purchases/${id}`}>
              <ArrowLeft aria-hidden="true" />
              {t("back")}
            </Link>
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => window.print()}>
              <Printer aria-hidden="true" />
              {t("print")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isFetchingPdf}
              onClick={() => void openPdf()}
            >
              <ExternalLink aria-hidden="true" />
              {t("openPdf")}
            </Button>
            <Button
              type="button"
              disabled={isFetchingPdf}
              onClick={() => void downloadPdf()}
            >
              <Download aria-hidden="true" />
              {t("downloadPdf")}
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{t("language")}</p>
            <Select
              value={language}
              onValueChange={(value) =>
                setLanguage(value as PurchaseVoucherLanguage)
              }
            >
              <SelectTrigger aria-label={t("language")} className="w-full sm:max-w-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="my">မြန်မာ</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">{t("paperSize")}</p>
            <Select
              value={size}
              onValueChange={(value) => setSize(value as VoucherSize)}
            >
              <SelectTrigger aria-label={t("paperSize")} className="w-full sm:max-w-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a4">{t("sizeA4")}</SelectItem>
                <SelectItem value="receipt">{t("sizeReceipt")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">{t("printHint")}</p>
      </div>

      {query.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t("previewTitle")}
        </p>
      ) : null}

      {voucher ? (
        <div className="flex justify-center">
          <article
            className={`voucher-sheet print-area w-full rounded-md border bg-white p-6 text-sm text-black shadow-sm ${
              size === "receipt" ? "max-w-[80mm] p-3 text-xs" : "max-w-4xl"
            }`}
          >
            <header className="flex items-start justify-between gap-4 border-b border-dashed pb-4">
              <div className="flex items-center gap-3">
                {voucher.shop.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- API-controlled logo URL
                  <img
                    src={voucher.shop.logo_url}
                    alt={voucher.shop.name ?? label("shop", t("shop"))}
                    className="size-12 object-contain"
                  />
                ) : null}
                <div>
                  <p className="text-base font-semibold">
                    {voucher.shop.name ?? label("shop", t("shop"))}
                  </p>
                  {voucher.shop.address ? (
                    <p className="text-xs">{voucher.shop.address}</p>
                  ) : null}
                  {voucher.shop.phone ? (
                    <p className="text-xs">
                      {label("phone", t("phone"))}: {voucher.shop.phone}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="text-right">
                <h1 className="text-lg font-semibold uppercase">
                  {label("title", t("title"))}
                </h1>
                <p className="font-medium">{voucher.voucher_no}</p>
              </div>
            </header>

            <dl
              className={`grid gap-2 py-4 ${
                size === "receipt" ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3"
              }`}
            >
              <VoucherField
                label={label("voucher_no", t("voucherNo"))}
                value={voucher.voucher_no}
              />
              <VoucherField
                label={label("date", t("date"))}
                value={voucher.date}
              />
              <VoucherField
                label={label("seller", t("seller"))}
                value={voucher.seller.name ?? "—"}
              />
              <VoucherField
                label={label("prepared_by", t("preparedBy"))}
                value={voucher.prepared_by.name ?? "—"}
              />
              {voucher.seller.phone ? (
                <VoucherField
                  label={label("phone", t("phone"))}
                  value={voucher.seller.phone}
                />
              ) : null}
              {voucher.seller.address ? (
                <VoucherField
                  label={label("address", t("address"))}
                  value={voucher.seller.address}
                />
              ) : null}
            </dl>

            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-y border-black/40 text-xs uppercase">
                  <th className="py-1.5">
                    {label("rubber_type", t("rubberType"))}
                  </th>
                  <th className="py-1.5 text-right">
                    {label("weight", t("weight"))}
                  </th>
                  <th className="py-1.5 text-right">
                    {label("price", t("price"))}
                  </th>
                  <th className="py-1.5 text-right">
                    {label("amount", t("amount"))}
                  </th>
                </tr>
              </thead>
              <tbody>
                {voucher.items.map((item) => (
                  <tr key={item.rubber_type_id} className="border-b border-dashed">
                    <td className="py-1.5">
                      {item.rubber_type_name ?? item.code ?? "—"}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {formatLb(item.weight_in_lb)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {formatKyats(item.price_per_lb)}
                    </td>
                    <td className="py-1.5 text-right font-medium tabular-nums">
                      {formatKyats(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-b-2 border-black font-semibold">
                  <td className="py-2">{label("total", t("total"))}</td>
                  <td className="py-2 text-right tabular-nums">
                    {formatLb(voucher.totals.total_weight_lb)}
                  </td>
                  <td />
                  <td className="py-2 text-right tabular-nums">
                    {formatKyats(voucher.totals.total_amount)}
                  </td>
                </tr>
              </tfoot>
            </table>

            <dl
              className={`mt-4 grid gap-2 ${
                size === "receipt" ? "grid-cols-1" : "sm:grid-cols-3"
              }`}
            >
              <VoucherField
                label={label("paid", t("paid"))}
                value={formatKyats(voucher.totals.paid_amount)}
              />
              <VoucherField
                label={label("balance", t("balance"))}
                value={formatKyats(voucher.totals.balance)}
              />
              <VoucherField
                label={label("status", t("status"))}
                value={voucher.totals.status_label}
              />
            </dl>

            <section className="mt-6">
              <h2 className="mb-2 border-b border-dashed pb-1 text-xs font-semibold uppercase">
                {label("payments", t("payments"))}
              </h2>
              {voucher.payments.length === 0 ? (
                <p className="text-xs">{label("no_payments", t("noPayments"))}</p>
              ) : (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/30">
                      <th className="py-1">
                        {label("payment_date", t("paymentDate"))}
                      </th>
                      <th className="py-1">{label("method", t("method"))}</th>
                      <th className="py-1">
                        {label("reference", t("reference"))}
                      </th>
                      <th className="py-1 text-right">
                        {label("amount", t("amount"))}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {voucher.payments.map((payment) => (
                      <tr key={payment.id} className="border-b border-dashed">
                        <td className="py-1">{payment.payment_date}</td>
                        <td className="py-1">{payment.method_label}</td>
                        <td className="py-1">{payment.reference ?? "—"}</td>
                        <td className="py-1 text-right tabular-nums">
                          {formatKyats(payment.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            {size === "a4" ? (
              <div className="mt-10 grid grid-cols-2 gap-10 text-xs">
                <div className="border-t border-black pt-2 text-center">
                  {t("sellerSignature")}
                </div>
                <div className="border-t border-black pt-2 text-center">
                  {t("staffSignature")}
                </div>
              </div>
            ) : null}

            <p className="mt-6 text-center text-[10px] text-black/60">
              {t("printedAt")}: {printedAt}
            </p>
          </article>
        </div>
      ) : null}
    </div>
  );
}

function noopSubscribe() {
  return () => {};
}

function VoucherField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-black/60">
        {label}
      </dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  );
}
