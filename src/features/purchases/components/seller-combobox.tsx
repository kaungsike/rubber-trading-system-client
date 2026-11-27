"use client";

import { useTranslations } from "next-intl";

import { PartyCombobox } from "@/components/shared/party-combobox";

import type { SellerOnPurchase } from "../types";

type SellerComboboxProps = {
  value: number | string | null;
  onChange: (seller: SellerOnPurchase | null) => void;
  disabled?: boolean;
  invalid?: boolean;
};

export function SellerCombobox({
  value,
  onChange,
  disabled = false,
  invalid = false,
}: SellerComboboxProps) {
  const t = useTranslations("purchases");

  return (
    <PartyCombobox
      kind="sellers"
      value={value}
      onChange={(party) => {
        if (!party) {
          onChange(null);
          return;
        }

        onChange({
          id: party.id,
          name: party.name,
          phone: party.phone,
          address: party.address,
          note: party.note,
          deleted_at: party.deleted_at,
        });
      }}
      label={t("seller")}
      placeholder={t("sellerPlaceholder")}
      quickAddLabel={t("newSellerQuick")}
      disabled={disabled}
      invalid={invalid}
    />
  );
}
