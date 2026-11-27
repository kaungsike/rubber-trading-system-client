export type VoucherPaperSize = "a4" | "receipt";

const VOUCHER_PAPER_BASE_CLASS =
  "voucher-sheet print-area w-full rounded-md border bg-white text-sm text-black shadow-sm";

/** Shared paper classes for both purchase and sale voucher previews. */
export function voucherPaperClass(size: VoucherPaperSize): string {
  if (size === "receipt") {
    return `${VOUCHER_PAPER_BASE_CLASS} max-w-[80mm] p-3 text-xs`;
  }

  return `${VOUCHER_PAPER_BASE_CLASS} max-w-4xl p-6`;
}

/** Read an API-provided label with a UI translation fallback. */
export function voucherLabel(
  labels: Record<string, string> | undefined,
  key: string,
  fallback: string,
): string {
  return labels?.[key] ?? fallback;
}

export function VoucherField({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-black/60">
        {label}
      </dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  );
}
