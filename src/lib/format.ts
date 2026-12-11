import { format } from "date-fns";
import { enUS } from "date-fns/locale";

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

const MYANMAR_MONTHS = [
  "ဇန်နဝါရီ",
  "ဖေဖော်ဝါရီ",
  "မတ်",
  "ဧပြီ",
  "မေ",
  "ဇွန်",
  "ဇူလိုင်",
  "သြဂုတ်",
  "စက်တင်ဘာ",
  "အောက်တိုဘာ",
  "နိုဝင်ဘာ",
  "ဒီဇင်ဘာ",
];

export function formatLongDate(
  value: Date | string | number,
  locale: string,
): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  if (locale === "my") {
    return `${date.getDate()} ${MYANMAR_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  }

  return format(date, "do MMMM yyyy", { locale: enUS });
}
