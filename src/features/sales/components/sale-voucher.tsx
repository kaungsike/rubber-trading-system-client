"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";

import { SimpleVoucher } from "@/components/shared/simple-voucher";
import { VoucherToolbar } from "@/components/shared/voucher-toolbar";
import { voucherPaperClass } from "@/components/shared/voucher-paper";
import { formatPrintedAt } from "@/lib/date";

import { useSaleVoucher } from "../hooks";
import type { SaleVoucher, SaleVoucherLanguage, VoucherSize } from "../types";

type SaleVoucherProps = {
  id: number | string;
};

export function SaleVoucher({ id }: SaleVoucherProps) {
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

  const label = (key: keyof SaleVoucher["labels"], fallback: string) =>
    voucher?.labels[key] ?? fallback;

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
        backHref={`/sales/${id}`}
        backLabel={t("back")}
        onPrint={printVoucher}
        language={language}
        onLanguageChange={setLanguage}
        size={size}
        onSizeChange={setSize}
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
            <SimpleVoucher
              size={size}
              shopName={voucher.shop.name ?? label("shop", t("shop"))}
              title={label("title", t("saleTitle"))}
              voucherNo={voucher.voucher_no}
              date={voucher.date}
              partyLabel={label("buyer", t("buyer"))}
              partyName={voucher.buyer.name ?? "—"}
              items={voucher.items.map((item) => ({
                name: item.rubber_type_name ?? item.code ?? "—",
                weightLb: item.weight_sold_lb,
                pricePerLb: item.price_per_lb,
                amount: item.line_revenue,
              }))}
              labels={{
                date: label("date", t("date")),
                rubberType: label("rubber_type", t("rubberType")),
                weight: label("weight_sold", t("weightSold")),
                price: label("price", t("price")),
                amount: label("amount", t("amount")),
                total: label("total", t("total")),
                paid: label("paid", t("paid")),
                balance: label("balance", t("balance")),
              }}
              totalAmount={voucher.totals.total_revenue}
              paidAmount={voucher.totals.paid_amount}
              balance={voucher.totals.balance}
              statusLabel={voucher.totals.status_label}
              thankYou={label("thank_you", t("thankYou"))}
              preparedByLine={`${label("prepared_by", t("preparedBy"))} ${voucher.prepared_by.name ?? "—"}, ${printedAt}`}
            />
          </article>
        </div>
      ) : null}
    </div>
  );
}

function noopSubscribe() {
  return () => {};
}
