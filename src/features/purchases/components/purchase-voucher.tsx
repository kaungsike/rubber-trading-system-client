"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";

import { SimpleVoucher } from "@/components/shared/simple-voucher";
import { voucherLabel, voucherPaperClass } from "@/components/shared/voucher-paper";
import { VoucherToolbar } from "@/components/shared/voucher-toolbar";
import { formatPrintedAt } from "@/lib/date";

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
            <SimpleVoucher
              size={size}
              shopName={voucher.shop.name ?? label("shop", t("shop"))}
              title={label("title", t("title"))}
              voucherNo={voucher.voucher_no}
              date={voucher.date}
              partyLabel={label("seller", t("seller"))}
              partyName={voucher.seller.name ?? "—"}
              items={voucher.items.map((item) => ({
                name: item.rubber_type_name ?? item.code ?? "—",
                weightLb: item.weight_in_lb,
                pricePerLb: item.price_per_lb,
                amount: item.line_total,
              }))}
              labels={{
                date: label("date", t("date")),
                rubberType: label("rubber_type", t("rubberType")),
                weight: label("weight", t("weight")),
                price: label("price", t("price")),
                amount: label("amount", t("amount")),
                total: label("total", t("total")),
                paid: label("paid", t("paid")),
                balance: label("balance", t("balance")),
              }}
              totalAmount={voucher.totals.total_amount}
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
