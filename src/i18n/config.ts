export const locales = ["en", "my"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const localeCookie = "NEXT_LOCALE";

export function isLocale(value: string | null | undefined): value is Locale {
  return Boolean(value) && (locales as readonly string[]).includes(value as string);
}

export function getLocaleFromCookie(): Locale {
  if (typeof document === "undefined") {
    return defaultLocale;
  }

  const match = document.cookie.match(
    new RegExp(`(?:^|; )${localeCookie}=([^;]*)`),
  );

  return isLocale(match?.[1]) ? match[1] : defaultLocale;
}
