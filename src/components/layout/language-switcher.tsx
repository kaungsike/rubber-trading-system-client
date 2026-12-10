"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Check, Languages } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { localeCookie, locales, type Locale } from "@/i18n/config";
import { authApi } from "@/lib/auth-api";
import { authStore } from "@/lib/auth-store";

export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("language");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function changeLocale(nextLocale: Locale) {
    if (nextLocale === locale) {
      return;
    }

    // eslint-disable-next-line react-hooks/immutability -- browser cookie API, not React state
    document.cookie = `${localeCookie}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;

    const { token } = authStore.getState();

    if (token) {
      void authApi.updateLocale(nextLocale).then((response) => {
        authStore.setUser(response.data);
      }).catch(() => {
        // The API interceptor shows the error toast.
      });
    }

    startTransition(() => {
      router.refresh();
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-11 min-w-11 gap-2 px-3"
          aria-label={t("label")}
          disabled={isPending}
          data-lang-switcher
        >
          <Languages className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">
            {locale === "my" ? t("myanmar") : t("english")}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>{t("label")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {locales.map((value) => (
          <DropdownMenuItem
            key={value}
            onSelect={() => changeLocale(value)}
          >
            <span>{value === "my" ? t("myanmar") : t("english")}</span>
            {locale === value ? (
              <Check className="ml-auto size-4" aria-hidden="true" />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
