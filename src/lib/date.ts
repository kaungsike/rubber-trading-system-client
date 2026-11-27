/** Date helpers that always work in the shop's Asia/Yangon timezone. */

export type DatePreset = "today" | "week" | "month";
export type DateRange = { from: string; to: string };

const TIME_ZONE = "Asia/Yangon";

const ymdFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function partsInYangon(date: Date): { year: number; month: number; day: number } {
  const parts = ymdFormatter.formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
  };
}

/** Today's date in Asia/Yangon as YYYY-MM-DD. */
export function todayInYangon(now: Date = new Date()): string {
  const { year, month, day } = partsInYangon(now);

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function fromUtcDate(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
}

/** Date range for the common list presets, using Monday as the week start. */
export function dateRangePreset(preset: DatePreset, now: Date = new Date()): DateRange {
  const today = partsInYangon(now);
  const to = fromUtcDate(today.year, today.month, today.day);

  if (preset === "today") {
    return { from: to, to };
  }

  if (preset === "month") {
    return { from: fromUtcDate(today.year, today.month, 1), to };
  }

  const weekday = new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay();
  const daysSinceMonday = (weekday + 6) % 7;
  const monday = new Date(
    Date.UTC(today.year, today.month - 1, today.day - daysSinceMonday),
  );

  return {
    from: monday.toISOString().slice(0, 10),
    to,
  };
}

/** Format a timestamp for the voucher language in Asia/Yangon. */
export function formatPrintedAt(locale: "en" | "my", date: Date = new Date()): string {
  return new Intl.DateTimeFormat(locale === "my" ? "my-MM" : "en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
