"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppHeader } from "@/components/layout/app-header";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Sidebar } from "@/components/layout/sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const tNav = useTranslations("nav");

  const isMorePage = pathname === "/more";
  const isOnMoreSection = pathname.startsWith("/more/");
  const isPrintPage = pathname.endsWith("/print");

  const handleNavigate = (href: string) => {
    if (href === "#language") {
      const langSwitcher = document.querySelector('[data-lang-switcher]');
      if (langSwitcher) {
        (langSwitcher as HTMLElement).click();
      }
      return;
    }
    if (href === "#logout") {
      const logoutBtn = document.querySelector('[data-logout]');
      if (logoutBtn) {
        (logoutBtn as HTMLElement).click();
      }
      return;
    }
    router.push(href);
  };

  return (
    <TooltipProvider>
      <div className="flex min-h-svh bg-background">
        <aside
          data-app-chrome
          className="sticky top-0 hidden h-svh shrink-0 lg:block"
        >
          <Sidebar onNavigate={handleNavigate} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          />
          <main
            className="min-w-0 flex-1 pb-16 lg:pb-0"
            style={{ paddingBottom: "calc(76px + env(safe-area-inset-bottom))" }}
          >
            {isPrintPage ? (
              children
            ) : (
              <div className="mx-auto w-full min-w-0 max-w-[1400px] px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
                {children}
              </div>
            )}
          </main>
        </div>

        <BottomNav
          onNavigate={handleNavigate}
          className="lg:hidden"
        />

        <Sheet
          open={isMobileMenuOpen}
          onOpenChange={setIsMobileMenuOpen}
        >
          <SheetContent
            side="left"
            className="w-72 gap-0 p-0 sm:max-w-xs"
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{tNav("menu")}</SheetTitle>
            </SheetHeader>
            <Sidebar
              mobile
              onNavigate={() => {
                handleNavigate(pathname);
                setIsMobileMenuOpen(false);
              }}
            />
          </SheetContent>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}