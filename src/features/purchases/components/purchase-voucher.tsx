"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";

import { VoucherField, voucherLabel, voucherPaperClass } from "@/components/shared/voucher-paper";
import { VoucherToolbar } from "@/components/shared/voucher-toolbar";
import { formatPrintedAt } from "@/lib/date";
import { formatKyats, formatLb } from "@/lib/format";

import { usePurchaseVoucher } from "../hooks";
import type {
  PurchaseVoucherLanguage,
  VoucherSize,
} from "../types";
import {
  getStoredVoucherSize,
  storeVoucherSize,
} from "../voucher-print-size";

type PurchaseVoucherProps = {
  id: number | string;
};

export function PurchaseVoucher({ id }: PurchaseVoucherProps) {
  const appLocale = useLocale();
  const t = useTranslations("voucher");
  const [language, setLanguage] = useState<PurchaseVoucherLanguage>(
    appLocale === "my" ? "my" : "en",
  );
  const [size, setSize] = useState<VoucherSize>("a4");

  // Restore the last chosen paper size (set here or by the Buy success
  // screen); changing size below persists it for the next print.
  useEffect(() => {
    const stored = getStoredVoucherSize();
    if (stored) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from localStorage after mount
      setSize(stored);
    }
  }, []);

  function handleSizeChange(nextSize: VoucherSize) {
    setSize(nextSize);
    storeVoucherSize(nextSize);
  }

  // Bind the named print page to <body> so the whole voucher document uses a
  // single page box from page 1 (no blank transition page between <body> and
  // the voucher <article>).
  useEffect(() => {
    document.body.classList.remove("print-page-a4", "print-page-receipt");
    document.body.classList.add(`print-page-${size}`);
    return () => {
      document.body.classList.remove("print-page-a4", "print-page-receipt");
    };
  }, [size]);

  // Set CSS custom property for @page size so page.pdf(preferCSSPageSize: true)
  // picks up the correct size. This must be on :root before print media is emulated.
  useEffect(() => {
    document.documentElement.style.setProperty("--voucher-page-width", size === "receipt" ? "80mm" : "210mm");
    document.documentElement.style.setProperty("--voucher-page-height", size === "receipt" ? "auto" : "297mm");
    document.documentElement.style.setProperty("--voucher-page-margin", size === "receipt" ? "3mm 2mm" : "3mm");
    return () => {
      document.documentElement.style.removeProperty("--voucher-page-width");
      document.documentElement.style.removeProperty("--voucher-page-height");
      document.documentElement.style.removeProperty("--voucher-page-margin");
    };
  }, [size]);

  const printedAt = useSyncExternalStore(
    noopSubscribe,
    () => formatPrintedAt(language),
    () => "",
  );

  const query = usePurchaseVoucher(id, language);
  const voucher = query.data;

  const label = (key: string, fallback: string) =>
    voucherLabel(voucher?.labels, key, fallback);

  function printVoucher() {
    const previousTitle = document.title;
    document.title = `voucher-${voucher?.voucher_no ?? id}-${language}-${size}`;

    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restoreTitle);
    };

    window.addEventListener("afterprint", restoreTitle);
    window.print();
  }

  return (
    <div className="space-y-4 px-4 py-4 sm:px-6 sm:py-6 lg:px-8 print:m-0 print:p-0">
      <VoucherToolbar
        backHref={`/purchases/${id}`}
        backLabel={t("back")}
        onPrint={printVoucher}
        language={language}
        onLanguageChange={setLanguage}
        size={size}
        onSizeChange={handleSizeChange}
        languageLabel={t("language")}
        paperSizeLabel={t("paperSize")}
        a4Label={t("sizeA4")}
        receiptLabel={t("sizeReceipt")}
        printLabel={t("print")}
        printHint={t("printHint")}
      />

      {query.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t("previewTitle")}
        </p>
      ) : null}

      {voucher ? (
        <div className="flex justify-center print:m-0 print:p-0">
            <article
              className={voucherPaperClass(size)}
              data-print-size={size}
              lang={language}
            >
            <header className="flex items-start justify-between gap-1 border-b border-dashed pb-1">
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
              className={`grid gap-0.5 py-1 ${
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

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-y border-black/40 text-xs uppercase">
                    <th className="py-0.5">
                      {label("rubber_type", t("rubberType"))}
                    </th>
                    <th className="py-0.5 text-right">
                      {label("weight", t("weight"))}
                    </th>
                    <th className="py-0.5 text-right">
                      {label("price", t("price"))}
                    </th>
                    <th className="py-0.5 text-right">
                      {label("amount", t("amount"))}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {voucher.items.map((item, index) => (
                    <tr
                      key={`${item.rubber_type_id}-${index}`}
                      className="border-b border-dashed"
                    >
                      <td className="py-0.5">
                        {item.rubber_type_name ?? item.code ?? "—"}
                      </td>
                      <td className="py-0.5 text-right tabular-nums">
                        {formatLb(item.weight_in_lb)}
                      </td>
                      <td className="py-0.5 text-right tabular-nums">
                        {formatKyats(item.price_per_lb)}
                      </td>
                      <td className="py-0.5 text-right font-medium tabular-nums">
                        {formatKyats(item.line_total)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-b-2 border-black font-semibold">
                    <td className="py-0.5">{label("total", t("total"))}</td>
                    <td className="py-0.5 text-right tabular-nums">
                      {formatLb(voucher.totals.total_weight_lb)}
                    </td>
                    <td />
                    <td className="py-0.5 text-right tabular-nums">
                      {formatKyats(voucher.totals.total_amount)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-0 grid gap-2 sm:grid-cols-3" style={{ breakInside: "avoid" }}>
              <dl className="grid gap-0 grid-cols-1">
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

            <section className="mt-0" style={{ breakInside: "avoid" }}>
              <h2 className="mb-0 border-b border-dashed pb-0 text-xs font-semibold uppercase">
                {label("payments", t("payments"))}
              </h2>
              {voucher.payments.length === 0 ? (
                <p className="text-xs">{label("no_payments", t("noPayments"))}</p>
              ) : (
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/30">
                      <th className="py-0.5">
                        {label("payment_date", t("paymentDate"))}
                      </th>
                      <th className="py-0.5">{label("method", t("method"))}</th>
                      <th className="py-0.5">{label("reference", t("reference"))}</th>
                      <th className="py-0.5 text-right">
                        {label("amount", t("amount"))}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {voucher.payments.map((payment) => (
                      <tr key={payment.id} className="border-b border-dashed">
                        <td className="py-0.5">{payment.payment_date}</td>
                        <td className="py-0.5">{payment.method_label}</td>
                        <td className="py-0.5">{payment.reference ?? "—"}</td>
                        <td className="py-0.5 text-right tabular-nums">
                          {formatKyats(payment.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              </section>

              {size === "a4" ? (
                <div className="flex flex-col gap-1 text-center text-xs border-t border-black pt-1" style={{ breakInside: "avoid" }}>
                  {t("sellerSignature")}
                  {t("staffSignature")}
                </div>
              ) : null}
            </div>

            <p className="mt-0 text-center text-[10px] text-black/60" style={{ breakInside: "avoid" }}>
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
