import type { Locale } from "@/i18n/config";

export function localizedName(
  locale: Locale,
  english: string | null,
  myanmar: string | null,
): string {
  if (locale === "my" && myanmar) {
    return myanmar;
  }

  return english || myanmar || "—";
}
