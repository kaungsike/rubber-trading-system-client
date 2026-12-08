"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { mainNavigation } from "@/config/navigation";

type BottomNavProps = {
  onNavigate: (href: string) => void;
  className?: string;
};

export function BottomNav({ onNavigate, className }: BottomNavProps) {
  const pathname = usePathname();
  const tNav = useTranslations("nav");

  const items = mainNavigation;

  return (
    <nav
      data-app-chrome
      className={cn(
        "fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t bg-background/95 backdrop-blur px-2",
        className,
      )}
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {items.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.key !== "home" && pathname.startsWith(`${item.href}/`));
        const Icon = item.icon;

        return (
          <Link
            key={item.key}
            href={item.href}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(item.href);
            }}
            className={cn(
              "flex flex-col items-center gap-1 px-3 py-1.5 min-h-[48px] min-w-[48px] transition-colors",
              isActive
                ? "text-primary"
                : "text-muted-foreground/80 active:text-foreground",
            )}
            aria-current={isActive ? "page" : undefined}
          >
            <Icon className="size-5 shrink-0" aria-hidden="true" />
            <span className="text-xs font-medium leading-none truncate max-w-[60px]">
              {tNav(item.label)}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}