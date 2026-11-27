"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ChevronsUpDown, Plus } from "lucide-react";

import { PartyFormDialog } from "@/components/parties/party-form-dialog";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSellers } from "@/hooks/use-master-data";
import { sellersApi } from "@/lib/master-data-api";
import { cn } from "@/lib/utils";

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
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search, 250);

  const listQuery = useSellers({
    q: debouncedSearch.trim() || undefined,
    is_active: true,
    per_page: 20,
  });

  const selectedQuery = useQuery({
    queryKey: ["sellers", "detail", value],
    queryFn: () => sellersApi.show(value as number | string),
    enabled: value !== null && value !== undefined,
  });

  const selectedName =
    selectedQuery.data?.data.name ?? (value === null ? null : String(value));

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label={t("seller")}
            aria-invalid={invalid || undefined}
            disabled={disabled}
            className={cn(
              "w-full justify-between font-normal",
              invalid && "border-destructive",
            )}
          >
            <span className="truncate">{selectedName ?? t("sellerPlaceholder")}</span>
            <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              value={search}
              onValueChange={setSearch}
              placeholder={t("sellerPlaceholder")}
              aria-label={tCommon("search")}
            />
            <CommandList>
              <CommandEmpty>{tCommon("noData")}</CommandEmpty>
              {(listQuery.data?.items ?? []).map((seller) => (
                <CommandItem
                  key={seller.id}
                  value={String(seller.id)}
                  onSelect={() => {
                    onChange({
                      id: seller.id,
                      name: seller.name,
                      phone: seller.phone,
                      address: seller.address,
                      note: seller.note,
                      deleted_at: seller.deleted_at,
                    });
                    setOpen(false);
                  }}
                >
                  <span className="flex flex-col">
                    <span>{seller.name}</span>
                    {seller.phone ? (
                      <span className="text-xs text-muted-foreground">
                        {seller.phone}
                      </span>
                    ) : null}
                  </span>
                </CommandItem>
              ))}
            </CommandList>
            <div className="border-t p-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  setOpen(false);
                  setQuickAddOpen(true);
                }}
              >
                <Plus aria-hidden="true" />
                {t("newSellerQuick")}
              </Button>
            </div>
          </Command>
        </PopoverContent>
      </Popover>

      {quickAddOpen ? (
        <PartyFormDialog
          kind="sellers"
          party={null}
          onClose={() => setQuickAddOpen(false)}
          onCreated={(seller) =>
            onChange({
              id: seller.id,
              name: seller.name,
              phone: seller.phone,
              address: seller.address,
              note: seller.note ?? null,
              deleted_at: seller.deleted_at ?? null,
            })
          }
        />
      ) : null}
    </>
  );
}
