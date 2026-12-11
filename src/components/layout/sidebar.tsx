"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

import { ScrollArea } from "@/components/ui/scroll-area";
import { mainNavigation, moreNavigation, moreSections, filterNavigationForRole } from "@/config/navigation";
import { useAuth } from "@/lib/auth-store";

type SidebarProps = {
  mobile?: boolean;
  onNavigate: (href: string) => void;
};

export function Sidebar({ mobile = false, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const tNav = useTranslations("nav");
  const tMore = useTranslations("more");
  const tApp = useTranslations("app");
  const { role } = useAuth();

  const mainItems = filterNavigationForRole(mainNavigation, role);
  const mainHrefs = new Set(mainItems.map((item) => item.href));

  return (
    <div
      className={cn(
        "flex h-full flex-col border-r bg-sidebar text-sidebar-foreground",
        mobile ? "w-full" : "w-64",
      )}
    >
      <div className="flex h-16 shrink-0 items-center border-b px-4">
        <Link
          href="/"
          onClick={() => onNavigate("/")}
          className="flex min-w-0 items-center gap-2"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
            {tApp("shortName")}
          </span>
          <span className="truncate text-sm font-semibold">{tApp("name")}</span>
        </Link>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <nav className="flex flex-col gap-1 p-2">
          {mainItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.key !== "home" && pathname.startsWith(`${item.href}/`));

            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.href);
                }}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-3 text-base font-medium transition-colors min-h-[48px]",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{tNav(item.label)}</span>
              </Link>
            );
          })}

          <div className="border-t my-2" />

          {moreSections.map((section) => {
            const items = filterNavigationForRole(
              moreNavigation[section.key],
              role,
            ).filter((item) => !mainHrefs.has(item.href));
            if (items.length === 0) return null;

            return (
              <div key={section.key} className="space-y-1">
                {items.length > 1 ? (
                  <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {tMore(section.label)}
                  </p>
                ) : null}
                {items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(item.href);
                      }}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors min-h-[48px]",
                        isActive
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{tMore(item.label)}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </ScrollArea>
    </div>
  );
}