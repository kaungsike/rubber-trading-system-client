"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronsUpDown, Plus } from "lucide-react";

import { PartyFormDialog } from "@/components/parties/party-form-dialog";
import type { Party } from "@/components/parties/shared";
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
import { useBuyers, useSellers } from "@/hooks/use-master-data";
import type { Buyer, Seller } from "@/lib/api-contracts";
import { buyersApi, sellersApi } from "@/lib/master-data-api";
import { cn } from "@/lib/utils";

export type PartyOption = {
  id: number | string;
  name: string;
  company_name?: string | null;
  phone: string | null;
  address: string | null;
  note: string | null;
  deleted_at: string | null;
};

type PartyComboboxProps = {
  kind: "sellers" | "buyers";
  value: number | string | null;
  onChange: (party: PartyOption | null) => void;
  label: string;
  placeholder: string;
  quickAddLabel: string;
  disabled?: boolean;
  invalid?: boolean;
};

function toOption(party: Seller | Buyer): PartyOption {
  return {
    id: party.id,
    name: party.name,
    company_name: "company_name" in party ? party.company_name : null,
    phone: party.phone,
    address: party.address,
    note: party.note ?? null,
    deleted_at: party.deleted_at ?? null,
  };
}

function subtitle(party: Seller | Buyer): string | null {
  const company = "company_name" in party ? party.company_name : null;

  return [company, party.phone].filter(Boolean).join(" · ") || null;
}

export function PartyCombobox({
  kind,
  value,
  onChange,
  label,
  placeholder,
  quickAddLabel,
  disabled = false,
  invalid = false,
}: PartyComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search, 250);

  const sellerList = useSellers({
    q: debouncedSearch.trim() || undefined,
    is_active: true,
    per_page: 20,
  });
  const buyerList = useBuyers({
    q: debouncedSearch.trim() || undefined,
    is_active: true,
    per_page: 20,
  });
  const listQuery = kind === "sellers" ? sellerList : buyerList;

  const sellerDetail = useQuery({
    queryKey: ["sellers", "detail", value],
    queryFn: () => sellersApi.show(value as number | string),
    enabled: kind === "sellers" && value !== null && value !== undefined,
  });
  const buyerDetail = useQuery({
    queryKey: ["buyers", "detail", value],
    queryFn: () => buyersApi.show(value as number | string),
    enabled: kind === "buyers" && value !== null && value !== undefined,
  });
  const selected =
    kind === "sellers" ? sellerDetail.data?.data : buyerDetail.data?.data;
  const selectedName = selected?.name ?? (value === null ? null : String(value));

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label={label}
            aria-invalid={invalid || undefined}
            disabled={disabled}
            className={cn(
              "w-full justify-between font-normal",
              invalid && "border-destructive",
            )}
          >
            <span className="truncate">{selectedName ?? placeholder}</span>
            <ChevronsUpDown className="size-4 shrink-0 opacity-50" aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              value={search}
              onValueChange={setSearch}
              placeholder={placeholder}
              aria-label={label}
            />
            <CommandList>
              <CommandEmpty>{placeholder}</CommandEmpty>
              {(listQuery.data?.items ?? []).map((party) => (
                <CommandItem
                  key={party.id}
                  value={String(party.id)}
                  onSelect={() => {
                    onChange(toOption(party));
                    setOpen(false);
                  }}
                >
                  <span className="flex flex-col">
                    <span>{party.name}</span>
                    {subtitle(party) ? (
                      <span className="text-xs text-muted-foreground">
                        {subtitle(party)}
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
                {quickAddLabel}
              </Button>
            </div>
          </Command>
        </PopoverContent>
      </Popover>

      {quickAddOpen ? (
        <PartyFormDialog
          kind={kind}
          party={null}
          onClose={() => setQuickAddOpen(false)}
          onCreated={(party: Party) => onChange(toOption(party))}
        />
      ) : null}
    </>
  );
}
