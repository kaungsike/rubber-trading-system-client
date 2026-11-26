import { format } from "date-fns";

function toNumber(value: number | string): number {
  return typeof value === "number" ? value : Number(value);
}

export function formatKyats(value: number | string): string {
  const amount = toNumber(value);

  if (!Number.isFinite(amount)) {
    return "—";
  }

  return `${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(amount)} Ks`;
}

export function formatLb(value: number | string): string {
  const amount = toNumber(value);

  if (!Number.isFinite(amount)) {
    return "—";
  }

  return `${amount.toFixed(2)} lb`;
}

export function formatDate(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return format(date, "dd MMM yyyy");
}
