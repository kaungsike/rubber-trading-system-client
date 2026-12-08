"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { moreNavigation, moreSections, filterNavigationForRole } from "@/config/navigation";
import { useAuth } from "@/lib/auth-store";

export default function MorePage() {
  const tMore = useTranslations("more");
  const tNav = useTranslations("nav");
  const { role } = useAuth();

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">{tNav("more")}</h1>
        <p className="text-muted-foreground">
          {tMore("sections.description")}
        </p>
      </header>

      {moreSections.map((section) => {
        const items = filterNavigationForRole(
          moreNavigation[section.key],
          role,
        );
        if (items.length === 0) return null;

        return (
          <section key={section.key} className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              {tMore(section.label)}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const Icon = item.icon;
                const isSpecialAction =
                  item.key === "language" || item.key === "logout";

                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={(e) => {
                      if (isSpecialAction) {
                        e.preventDefault();
                        const target = document.querySelector(
                          item.key === "language"
                            ? '[data-lang-switcher] button'
                            : '[data-logout] button',
                        );
                        if (target) (target as HTMLElement).click();
                      }
                    }}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg border p-4 transition-all hover:border-primary/50 hover:bg-accent/50 min-h-[48px]",
                      isSpecialAction && "cursor-pointer",
                    )}
                  >
                    <div
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary",
                      )}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <span className="font-medium text-base truncate">
                      {tMore(item.label)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}