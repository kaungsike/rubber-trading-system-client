"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronsUpDown, X } from "lucide-react";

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
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { expensesApi } from "../api";
import { expenseKeys } from "../hooks";
import type { VoucherLinkOption } from "../types";

type VoucherComboboxProps = {
  value: VoucherLinkOption | null;
  onChange: (value: VoucherLinkOption | null) => void;
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  emptyLabel: string;
  purchaseLabel: string;
  saleLabel: string;
  clearLabel: string;
  disabled?: boolean;
  invalid?: boolean;
};

export function VoucherCombobox({
  value,
  onChange,
  label,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  purchaseLabel,
  saleLabel,
  clearLabel,
  disabled = false,
  invalid = false,
}: VoucherComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);

  const options = useQuery({
    queryKey: expenseKeys.vouchers(debouncedSearch.trim()),
    queryFn: () => expensesApi.searchVouchers(debouncedSearch),
    enabled: open && debouncedSearch.trim().length > 0,
  });

  const selectedLabel = value
    ? `${value.kind === "purchase" ? purchaseLabel : saleLabel} · ${value.voucher_no}`
    : null;

  return (
    <div className="flex items-center gap-2">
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
              "min-w-0 flex-1 justify-between font-normal",
              invalid && "border-destructive",
            )}
          >
            <span className="truncate">{selectedLabel ?? placeholder}</span>
            <ChevronsUpDown
              className="size-4 shrink-0 opacity-50"
              aria-hidden="true"
            />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] p-0"
          align="start"
        >
          <Command shouldFilter={false}>
            <CommandInput
              value={search}
              onValueChange={setSearch}
              placeholder={searchPlaceholder}
            />
            <CommandList>
              <CommandEmpty>
                {debouncedSearch.trim() === ""
                  ? searchPlaceholder
                  : emptyLabel}
              </CommandEmpty>
              {(options.data ?? []).map((option) => (
                <CommandItem
                  key={`${option.kind}-${option.id}`}
                  value={`${option.kind}-${option.id}`}
                  onSelect={() => {
                    onChange(option);
                    setOpen(false);
                    setSearch("");
                  }}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">
                      {option.kind === "purchase" ? purchaseLabel : saleLabel} ·{" "}
                      {option.voucher_no}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {option.date ? formatDate(option.date) : "—"}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {value ? (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={clearLabel}
          title={clearLabel}
          disabled={disabled}
          onClick={() => onChange(null)}
        >
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}
