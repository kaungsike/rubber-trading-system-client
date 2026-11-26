"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronsLeft, ChevronsRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { navigationForRole } from "@/config/navigation";
import { useAuth } from "@/lib/auth-store";
import { cn } from "@/lib/utils";

type AppSidebarProps = {
  mobile?: boolean;
  onNavigate?: () => void;
};

export function AppSidebar({ mobile = false, onNavigate }: AppSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const pathname = usePathname();
  const tNav = useTranslations("nav");
  const tApp = useTranslations("app");
  const tSidebar = useTranslations("sidebar");
  const { role } = useAuth();

  const items = navigationForRole(role);
  const collapsed = !mobile && isCollapsed;

  return (
    <div
      className={cn(
        "flex h-full flex-col border-r bg-sidebar text-sidebar-foreground transition-[width] duration-200",
        mobile ? "w-full" : collapsed ? "w-[4.5rem]" : "w-64",
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b px-4",
          collapsed && "justify-center px-2",
        )}
      >
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-2"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
            {tApp("shortName")}
          </span>
          {!collapsed ? (
            <span className="truncate text-sm font-semibold">
              {tApp("name")}
            </span>
          ) : null}
        </Link>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <nav className="flex flex-col gap-1 p-2">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

            const link = (
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                  collapsed && "justify-center px-2",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {!collapsed ? (
                  <span className="truncate">{tNav(item.key)}</span>
                ) : null}
              </Link>
            );

            return collapsed ? (
              <Tooltip key={item.key}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{tNav(item.key)}</TooltipContent>
              </Tooltip>
            ) : (
              <span key={item.key}>{link}</span>
            );
          })}
        </nav>
      </ScrollArea>

      {!mobile ? (
        <div className="shrink-0 border-t p-2">
          <Button
            type="button"
            variant="ghost"
            size={collapsed ? "icon" : "sm"}
            className={cn("w-full", collapsed ? "mx-auto" : "justify-start")}
            onClick={() => setIsCollapsed((value) => !value)}
            aria-label={
              collapsed ? tSidebar("expand") : tSidebar("collapse")
            }
          >
            {collapsed ? (
              <ChevronsRight className="size-4" aria-hidden="true" />
            ) : (
              <>
                <ChevronsLeft className="size-4" aria-hidden="true" />
                <span>{tSidebar("collapse")}</span>
              </>
            )}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
