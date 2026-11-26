import en from "../../messages/en.json";
import my from "../../messages/my.json";

import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

const dictionaries: Record<Locale, unknown> = { en, my };

export function translate(locale: string | null | undefined, key: string): string {
  const dictionary = dictionaries[isLocale(locale) ? locale : defaultLocale];

  const value = key.split(".").reduce<unknown>((current, part) => {
    if (
      current &&
      typeof current === "object" &&
      part in (current as Record<string, unknown>)
    ) {
      return (current as Record<string, unknown>)[part];
    }

    return undefined;
  }, dictionary);

  return typeof value === "string" ? value : key;
}
