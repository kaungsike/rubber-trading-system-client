"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { mainNavigation, filterNavigationForRole } from "@/config/navigation";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { UserMenu } from "@/components/layout/user-menu";
import { useAuth } from "@/lib/auth-store";

type AppHeaderProps = {
  onOpenMobileMenu: () => void;
};

export function AppHeader({ onOpenMobileMenu }: AppHeaderProps) {
  const pathname = usePathname();
  const tNav = useTranslations("nav");
  const tApp = useTranslations("app");
  const tSidebar = useTranslations("sidebar");
  const { role } = useAuth();

  const currentItem = filterNavigationForRole(mainNavigation, role).find(
    (item) =>
      pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  const title = currentItem ? tNav(currentItem.label) : tApp("name");

  return (
    <header
      data-app-chrome
      className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b bg-background/95 px-4 backdrop-blur sm:gap-3 sm:px-6"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11 lg:hidden"
        onClick={onOpenMobileMenu}
        aria-label={tSidebar("openMenu")}
      >
        <Menu className="size-5" aria-hidden="true" />
      </Button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold sm:text-lg">
          {title}
        </h1>
      </div>

      <LanguageSwitcher />
      <UserMenu />
    </header>
  );
}
