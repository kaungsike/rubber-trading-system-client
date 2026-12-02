"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";

import { VoucherToolbar } from "@/components/shared/voucher-toolbar";
import { VoucherField, voucherPaperClass } from "@/components/shared/voucher-paper";
import { formatPrintedAt } from "@/lib/date";
import { formatKyats, formatLb } from "@/lib/format";
import { useVoucherPdf } from "@/hooks/use-voucher-pdf";

import { salesApi } from "../api";
import { useSaleVoucher } from "../hooks";
import type { SaleVoucher, SaleVoucherLanguage, VoucherSize } from "../types";

type SaleVoucherProps = {
  id: number | string;
  autoDownload?: boolean;
};

export function SaleVoucher({ id, autoDownload = false }: SaleVoucherProps) {
  const appLocale = useLocale();
  const t = useTranslations("voucher");
  const [language, setLanguage] = useState<SaleVoucherLanguage>(
    appLocale === "my" ? "my" : "en",
  );
  const [size, setSize] = useState<VoucherSize>("a4");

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

  const query = useSaleVoucher(id, language);
  const voucher = query.data;

  const printedAt = useSyncExternalStore(
    noopSubscribe,
    () => formatPrintedAt(language),
    () => "",
  );

  const { isFetchingPdf, downloadPdf, openPdf } = useVoucherPdf({
    fetchPdf: () => salesApi.voucherPdf(id, language, size).then((response) => response.data),
    voucherNo: voucher?.voucher_no,
    id,
    language,
    size,
    autoDownload,
  });

  const label = (key: keyof SaleVoucher["labels"], fallback: string) =>
    voucher?.labels[key] ?? fallback;

  return (
    <div className="space-y-4">
      <VoucherToolbar
        backHref={`/sales/${id}`}
        backLabel={t("back")}
        isFetchingPdf={isFetchingPdf}
        onDownload={() => void downloadPdf()}
        onOpen={() => void openPdf()}
        onPrint={() => window.print()}
        language={language}
        onLanguageChange={setLanguage}
        size={size}
        onSizeChange={setSize}
        languageLabel={t("language")}
        paperSizeLabel={t("paperSize")}
        a4Label={t("sizeA4")}
        receiptLabel={t("sizeReceipt")}
        printLabel={t("print")}
        openPdfLabel={t("openPdf")}
        downloadPdfLabel={t("downloadPdf")}
        printHint={t("printHint")}
      />

      {query.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          {t("previewTitle")}
        </p>
      ) : null}

      {voucher ? (
        <div className="flex justify-center">
            <article
              className={voucherPaperClass(size)}
              data-print-size={size}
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
                  {label("title", t("saleTitle"))}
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
                label={label("buyer", t("buyer"))}
                value={voucher.buyer.name ?? "—"}
              />
              {voucher.buyer.company_name ? (
                <VoucherField
                  label={label("company", t("company"))}
                  value={voucher.buyer.company_name}
                />
              ) : null}
              {voucher.buyer.phone ? (
                <VoucherField
                  label={label("phone", t("phone"))}
                  value={voucher.buyer.phone}
                />
              ) : null}
              {voucher.buyer.address ? (
                <VoucherField
                  label={label("address", t("address"))}
                  value={voucher.buyer.address}
                />
              ) : null}
              <VoucherField
                label={label("prepared_by", t("preparedBy"))}
                value={voucher.prepared_by.name ?? "—"}
              />
            </dl>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-y border-black/40 text-xs uppercase">
                    <th className="py-0.5">{label("rubber_type", t("rubberType"))}</th>
                    {size === "a4" ? (
                      <th className="py-0.5 text-xs">
                        {label("lot_reference", t("lotReference"))}
                      </th>
                    ) : null}
                    <th className="py-0.5 text-right">
                      {label("weight_out", t("weightOut"))}
                    </th>
                    <th className="py-0.5 text-right">
                      {label("weight_sold", t("weightSold"))}
                    </th>
                    <th className="py-0.5 text-right">
                      {label("shrinkage", t("shrinkage"))}
                    </th>
                    <th className="py-0.5 text-right">{label("price", t("price"))}</th>
                    <th className="py-0.5 text-right">{label("amount", t("amount"))}</th>
                  </tr>
                </thead>
                <tbody>
                  {voucher.items.map((item, index) => (
                    <tr key={`${item.rubber_type_id}-${index}`} className="border-b border-dashed">
                      <td className="py-0.5">
                        {item.rubber_type_name ?? item.code ?? "—"}
                      </td>
                      {size === "a4" ? (
                        <td className="py-0.5 text-xs">
                          {item.lot_voucher_no ?? "—"}
                          {item.lot_purchase_date ? (
                            <span className="block text-[10px]">
                              {item.lot_purchase_date}
                            </span>
                          ) : null}
                        </td>
                      ) : null}
                      <td className="py-0.5 text-right tabular-nums">
                        {formatLb(item.weight_out_lb)}
                      </td>
                      <td className="py-0.5 text-right tabular-nums">
                        {formatLb(item.weight_sold_lb)}
                      </td>
                      <td className="py-0.5 text-right tabular-nums">
                        {formatLb(item.shrinkage_lb)}
                      </td>
                      <td className="py-0.5 text-right tabular-nums">
                        {formatKyats(item.price_per_lb)}
                      </td>
                      <td className="py-0.5 text-right font-medium tabular-nums">
                        {formatKyats(item.line_revenue)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-b-2 border-black font-semibold">
                    <td className="py-0.5" colSpan={size === "a4" ? 2 : 1}>
                      {label("total", t("total"))}
                    </td>
                    <td className="py-0.5 text-right tabular-nums">
                      {formatLb(voucher.totals.total_weight_out_lb)}
                    </td>
                    <td className="py-0.5 text-right tabular-nums">
                      {formatLb(voucher.totals.total_weight_sold_lb)}
                    </td>
                    <td className="py-0.5 text-right tabular-nums">
                      {formatLb(voucher.totals.total_shrinkage_lb)}
                    </td>
                    <td />
                    <td className="py-0.5 text-right tabular-nums">
                      {formatKyats(voucher.totals.total_revenue)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {size === "a4" && voucher.subtotals.length > 1 ? (
              <section className="mt-0" style={{ breakInside: "avoid" }}>
                <h2 className="mb-0 border-b border-dashed pb-0 text-xs font-semibold uppercase">
                  {label("subtotal", t("subtotal"))}
                </h2>
                <table className="w-full border-collapse text-left text-xs break-inside-avoid">
                  <thead>
                    <tr className="border-b border-black/30">
                      <th className="py-0.5">{label("rubber_type", t("rubberType"))}</th>
                      <th className="py-0.5 text-right">{label("total_weight_out", t("totalWeightOut"))}</th>
                      <th className="py-0.5 text-right">{label("total_weight_sold", t("totalWeightSold"))}</th>
                      <th className="py-0.5 text-right">{label("total_revenue", t("totalRevenue"))}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {voucher.subtotals.map((subtotal) => (
                      <tr key={subtotal.rubber_type_id} className="border-b border-dashed">
                        <td className="py-0.5">{subtotal.rubber_type_name ?? subtotal.code ?? "—"}</td>
                        <td className="py-0.5 text-right tabular-nums">{formatLb(subtotal.total_weight_out_lb)}</td>
                        <td className="py-0.5 text-right tabular-nums">{formatLb(subtotal.total_weight_sold_lb)}</td>
                        <td className="py-0.5 text-right tabular-nums">{formatKyats(subtotal.total_revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            ) : null}

            <div className="mt-0 grid gap-2 sm:grid-cols-3" style={{ breakInside: "avoid" }}>
              <dl className="grid gap-0 grid-cols-1">
                <VoucherField
                  label={label("total_revenue", t("totalRevenue"))}
                  value={formatKyats(voucher.totals.total_revenue)}
                />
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
                        <th className="py-0.5">{label("payment_date", t("paymentDate"))}</th>
                        <th className="py-0.5">{label("method", t("method"))}</th>
                        <th className="py-0.5">{label("reference", t("reference"))}</th>
                        <th className="py-0.5 text-right">{label("amount", t("amount"))}</th>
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
                  {label("buyer_signature", t("buyerSignature"))}
                  {label("shop_signature", t("shopSignature"))}
                </div>
              ) : null}
            </div>

            <p className="mt-0 text-center text-[10px] text-black/60" style={{ breakInside: "avoid" }}>
              {label("printed_at", t("printedAt"))}: {printedAt}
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
