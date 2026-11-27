"use client";

import { useTranslations } from "next-intl";

import { PartyCombobox } from "@/components/shared/party-combobox";

type BuyerComboboxProps = {
  value: number | string | null;
  onChange: (buyer: { id: number | string; name: string } | null) => void;
  disabled?: boolean;
  invalid?: boolean;
};

export function BuyerCombobox({
  value,
  onChange,
  disabled = false,
  invalid = false,
}: BuyerComboboxProps) {
  const t = useTranslations("sales");

  return (
    <PartyCombobox
      kind="buyers"
      value={value}
      onChange={(party) => {
        if (!party) {
          onChange(null);
          return;
        }

        onChange({ id: party.id, name: party.name });
      }}
      label={t("buyer")}
      placeholder={t("buyerPlaceholder")}
      quickAddLabel={t("newBuyerQuick")}
      disabled={disabled}
      invalid={invalid}
    />
  );
}
